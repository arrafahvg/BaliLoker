import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Writes for visitor job reports (spec §24). Inserts into `job_reports`
 * via the service-role client (bypasses RLS; the route is the trusted path.
 *
 * Duplicate protection (§25): a given job+reason that already has an OPEN
 * report won't be re-inserted, preventing report spam stacking.
 */

export interface CreateReportInput {
  jobId: string;
  reason: string;      // canonical reason code (see map below)
  details: string | null;
}

// Canonical codes stored in `job_reports.reason`. Both the id and en
// display strings (used by the UI dialog) map onto these.
const REASON_CANONICAL: Record<string, string> = {
  // en (spec §24 list)
  "Scam": "scam",
  "Fake vacancy": "fake_vacancy",
  "Incorrect information": "incorrect_information",
  "Expired vacancy": "expired_vacancy",
  "Misleading salary": "misleading_salary",
  "Prohibited content": "prohibited_content",
  "Discrimination": "discrimination",
  "Other": "other",
  // id
  "Penipuan": "scam",
  "Lowongan palsu": "fake_vacancy",
  "Informasi salah": "incorrect_information",
  "Lowongan kedaluwarsa": "expired_vacancy",
  "Gaji menyesatkan": "misleading_salary",
  "Konten dilarang": "prohibited_content",
  "Diskriminasi": "discrimination",
  "Lainnya": "other",
};

/** Normalizes a localized reason label to its canonical code, or null if invalid. */
export function canonicalReason(reason: string): string | null {
  return REASON_CANONICAL[reason.trim()] ?? null;
}

export type CreateReportResult = { id: string } | { duplicate: true };

export async function createJobReport(input: CreateReportInput): Promise<CreateReportResult> {
  // 1) Confirm the job exists before linking a report to it.
  const { data: job } = await supabaseAdmin
    .from("jobs")
    .select("id")
    .eq("id", input.jobId)
    .maybeSingle();
  if (!job) throw new Error("JOB_NOT_FOUND");

  // 2) Rate-limit report stacking for the same OPEN job+reason (§25)..
 const { data: dup } = await supabaseAdmin
    .from("job_reports")
    .select("id")
    .eq("job_id", input.jobId)
    .eq("reason", input.reason)
    .eq("status", "OPEN")
    .limit(1)
    .maybeSingle();
  if (dup) return { duplicate: true };

  // 3) Insert the report.

  const { data, error } = await supabaseAdmin
    .from("job_reports")
    .insert({
      job_id: input.jobId,
      reason: input.reason,
      details: input.details,
    })
    .select("id")
    .single();
  if (error) throw new Error("REPORT_CREATE_FAILED");
  return { id: data.id };
}