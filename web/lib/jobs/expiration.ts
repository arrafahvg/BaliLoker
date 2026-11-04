import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { processQueuedNotifications } from "@/lib/email/notifications";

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
  jobsArchived: number;
  paymentsExpired: number;
  /** QUEUED email notifications processed (sent / failed) this run. */
  notificationsProcessed: number;
  notificationsSent: number;
  notificationsFailed: number;
  /** Expired unpaid CV drafts removed this run. */
  cvDraftsPurged: number;
  ranAt: string;
}

/**
 * Reads a positive numeric setting from `system_settings` (admin-editable via
 * /admin/settings, spec §81). Falls back to `fallback` when missing/invalid.
 */
async function getNumericSetting(key: string, fallback: number): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("system_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();
  if (error) return fallback;
  const v = data?.value;
  if (typeof v === "number" && Number.isFinite(v) && v > 0) return v;
  return fallback;
}

/** How long a closed (EXPIRED) job stays publicly visible before archiving. */
const DEFAULT_ARCHIVE_AFTER_DAYS = 180;

/**
 * Closed (EXPIRED) jobs leave the active listings immediately, but their
 * detail page stays publicly visible as "Lowongan Ditutup" (§48) so seekers
 * and employers keep a permanent record. After the configured number of days
 * (`job_archive_after_days`, default 90) the record is archived (REMOVED) and
 * disappears from the public site entirely.
 */
export async function archiveOldClosedJobs(): Promise<number> {
  const days = await getNumericSetting("job_archive_after_days", DEFAULT_ARCHIVE_AFTER_DAYS);
  const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data, error } = await supabaseAdmin
    .from("jobs")
    .update({ status: "REMOVED", updated_at: new Date().toISOString() })
    .eq("status", "EXPIRED")
    .or(`publication_end.lt.${cutoff},and(publication_end.is.null,created_at.lt.${cutoff})`)
    .select("id");

  if (error) throw new Error(`ARCHIVE_JOBS_FAILED: ${error.message}`);
  return data?.length ?? 0;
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

/** Stale PENDING payments (older than the configured expiry, default 24h). */
export async function expireStalePayments(): Promise<number> {
  const hours = await getNumericSetting("payment_expiry_hours", 24);
  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabaseAdmin
    .from("payments")
    .update({ status: "EXPIRED" })
    .eq("status", "PENDING")
    .lt("created_at", cutoff)
    .select("id");

  if (error) throw new Error(`EXPIRE_PAYMENTS_FAILED: ${error.message}`);
  return data?.length ?? 0;
}

/**
 * Removes CV drafts that reached their expiry date (90 days by default, set on
 * `cv_documents.expires_at`). Only unpaid rows are touched: a PURCHASED CV is the
 * buyer's document and must never be deleted (docs/BALI_KERJA_CV_MAKER_SPEC.md §7).
 */
export async function purgeExpiredCvDrafts(): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("cv_documents")
    .delete()
    .in("status", ["DRAFT", "SAVED"])
    .lt("expires_at", new Date().toISOString())
    .select("id");

  if (error) throw new Error(`PURGE_CV_DRAFTS_FAILED: ${error.message}`);
  return data?.length ?? 0;
}

/** Runs all maintenance tasks once (idempotent — safe to run on any schedule). */
export async function runMaintenance(): Promise<ExpirationResult> {
  const [jobsExpired, jobsArchived, paymentsExpired, notifications, cvDraftsPurged] = await Promise.all([
    expireDueJobs(),
    archiveOldClosedJobs(),
    expireStalePayments(),
    // Email worker (§37): sends QUEUED notifications (inline sends that failed
    // earlier + admin-retried rows from /admin/notifications).
    processQueuedNotifications(),
    // CV drafts past their expiry date (never touches a purchased CV).
    purgeExpiredCvDrafts(),
  ]);
  return {
    jobsExpired,
    jobsArchived,
    paymentsExpired,
    notificationsProcessed: notifications.processed,
    notificationsSent: notifications.sent,
    notificationsFailed: notifications.failed,
    cvDraftsPurged,
    ranAt: new Date().toISOString(),
  };
}