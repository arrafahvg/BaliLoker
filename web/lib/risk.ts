import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type RiskSeverity = "LOW" | "MEDIUM" | "HIGH";

export interface RiskFlag {
  flag: string;
  severity: RiskSeverity;
  detail: string;
  auto_detected: boolean;
}

// Client-side mirror of the DB detect_risk_flags function (§26).
// Runs at submission time so warnings exist before admin review.
export function detectRiskSignals(input: {
  title: string;
  salaryMin: number | null;
  salaryMax: number | null;
  contactEmail: string;
}): RiskFlag[] {
  const flags: RiskFlag[] = [];
  const { title, salaryMin, salaryMax, contactEmail } = input;

  if (salaryMax != null && salaryMax > 50_000_000) {
    flags.push({ flag: "HIGH_SALARY", severity: "MEDIUM", detail: "Gaji maksimum di atas Rp50 juta", auto_detected: true });
  }
  if (salaryMin != null && salaryMin > 100_000_000) {
    flags.push({ flag: "VERY_HIGH_SALARY", severity: "HIGH", detail: "Gaji minimum di atas Rp100 juta", auto_detected: true });
  }

  if (title && title.length > 5) {
    const upper = (title.match(/[A-Z]/g) || []).length;
    if (upper / title.length > 0.6) {
      flags.push({ flag: "EXCESSIVE_CAPS", severity: "LOW", detail: "Judul menggunakan terlalu banyak huruf kapital", auto_detected: true });
    }
  }

  const suspiciousDomains = /@(guerrillamail|tempmail|10minutemail|mailinator)\./i;
  if (contactEmail && suspiciousDomains.test(contactEmail)) {
    flags.push({ flag: "SUSPICIOUS_EMAIL_DOMAIN", severity: "HIGH", detail: "Domain email sekali pakai terdeteksi", auto_detected: true });
  }

  return flags;
}

// Persist auto-detected flags for a job (called after submission is created).
export async function persistRiskFlags(jobId: string, flags: RiskFlag[]): Promise<void> {
  if (!flags.length) return;
  const rows = flags.map((f) => ({
    job_id: jobId,
    flag: f.flag,
    severity: f.severity,
    detail: f.detail,
    auto_detected: true,
  }));
  await supabaseAdmin.from("risk_flags").insert(rows);
}

// Fetch risk flags for a job.
export async function getRiskFlags(jobId: string): Promise<RiskFlag[]> {
  const { data } = await supabaseAdmin
    .from("risk_flags")
    .select("flag,severity,detail,auto_detected")
    .eq("job_id", jobId)
    .eq("resolved", false)
    .order("created_at", { ascending: false });
  return (data ?? []).map((r) => ({
    flag: r.flag,
    severity: r.severity as RiskSeverity,
    detail: r.detail ?? "",
    auto_detected: r.auto_detected,
  }));
}

// FLAG action: admin manually flags a job in moderation.
export async function flagJob(jobId: string, adminId: string, reason: string): Promise<void> {
  await supabaseAdmin.from("risk_flags").insert({
    job_id: jobId,
    flag: "MANUAL_FLAG",
    severity: "HIGH",
    detail: reason,
    auto_detected: false,
  });
  await supabaseAdmin.from("audit_logs").insert({
    admin_id: adminId,
    action: "HIDE_JOB",
    entity: "job",
    entity_id: jobId,
    new_value: { flag: "MANUAL_FLAG", reason },
  });
}

// Resolve a risk flag.
export async function resolveFlag(flagId: string, adminId: string): Promise<void> {
  await supabaseAdmin
    .from("risk_flags")
    .update({ resolved: true, resolved_by: adminId, resolved_at: new Date().toISOString() })
    .eq("id", flagId);
}
