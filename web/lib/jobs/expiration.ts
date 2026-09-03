import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Scheduled maintenance automation (spec §48, §49).
 *
 * Job lifecycle: when `publication_end` is reached a PUBLISHED job becomes
 * EXPIRED (§48) — it disappears from active listings (RLS already enforces
 * `publication_end > now()`, this keeps the admin views and the private
 * management pages accurate) while the record itself is kept for history.
 *
 * Payment lifecycle: Midtrans transactions are created with a 1-day expiry
 * (§5), so PENDING payments older than 24h are marked EXPIRED; the employer
 * can then create a fresh payment for the same submission.
 *
 * Driven by GET /api/cron/maintenance (Vercel Cron) and, optionally, the
 * pg_cron schedule in supabase/migrations/003_automation.sql.
 */

export interface ExpirationResult {
  jobsExpired: number;
  paymentsExpired: number;
  ranAt: string;
}

/** PUBLISHED jobs whose publication window has ended → EXPIRED (§48). */
export async function expireDueJobs(): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("jobs")
    .update({ status: "EXPIRED", updated_at: new Date().toISOString() })
    .eq("status", "PUBLISHED")
    .not("publication_end", "is", null)
    .lt("publication_end", new Date().toISOString())
    .select("id");

  if (error) throw new Error(`EXPIRE_JOBS_FAILED: ${error.message}`);
  return data?.length ?? 0;
}

/** Stale PENDING payments (> 24h, matching the provider transaction expiry). */
export async function expireStalePayments(): Promise<number> {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabaseAdmin
    .from("payments")
    .update({ status: "EXPIRED" })
    .eq("status", "PENDING")
    .lt("created_at", cutoff)
    .select("id");

  if (error) throw new Error(`EXPIRE_PAYMENTS_FAILED: ${error.message}`);
  return data?.length ?? 0;
}

/** Runs all maintenance tasks once (idempotent — safe to run on any schedule). */
export async function runMaintenance(): Promise<ExpirationResult> {
  const [jobsExpired, paymentsExpired] = await Promise.all([expireDueJobs(), expireStalePayments()]);
  return { jobsExpired, paymentsExpired, ranAt: new Date().toISOString() };
}