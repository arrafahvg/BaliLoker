import type { Metadata } from "next";
import AdminView from "@/components/admin/admin-view";
import AdminDashboardLayout from "./admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Admin — BaliKerja",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const { data, error } = await supabaseAdmin
    .from("jobs")
    .select("id, title, company_name, description, area, salary_min, salary_max, job_categories(name), job_locations(name), job_packages(code), job_submissions!job_submissions_job_id_fkey(contact_name, contact_email, contact_phone, payments(paid_at, status, amount_idr))")
    .eq("status", "PENDING_REVIEW")
    .order("updated_at", { ascending: true });
  if (error) throw new Error("MODERATION_QUEUE_FAILED: " + error.message);
  // Fetch all open risk_flags for the pending jobs in one query
  const jobIds = (data ?? []).map((j) => j.id);
  const { data: allFlags } = await supabaseAdmin
    .from("risk_flags")
    .select("job_id, flag, severity, detail, auto_detected")
    .in("job_id", jobIds)
    .eq("resolved", false);
  const flagsByJob: Record<string, { flag: string; severity: "LOW" | "MEDIUM" | "HIGH"; detail: string; auto_detected: boolean }[]> = {};
  if (allFlags) {
    for (const f of allFlags) {
      if (!flagsByJob[f.job_id]) flagsByJob[f.job_id] = [];
      flagsByJob[f.job_id].push({ flag: f.flag, severity: f.severity as "LOW" | "MEDIUM" | "HIGH", detail: f.detail ?? "", auto_detected: f.auto_detected });
    }
  }

  const pendingJobs = (data ?? []).map((job) => {
    const category = Array.isArray(job.job_categories) ? job.job_categories[0] : job.job_categories;
    const location = Array.isArray(job.job_locations) ? job.job_locations[0] : job.job_locations;
    const pkg = Array.isArray(job.job_packages) ? job.job_packages[0] : job.job_packages;
    const submission = Array.isArray(job.job_submissions) ? job.job_submissions[0] : job.job_submissions;
    const payments = submission && Array.isArray(submission.payments) ? submission.payments : [];
    const payment = payments.find((item) => item.status === "PAID");
    const riskFlags = flagsByJob[job.id] ?? [];
    const isHighRisk =
      (job.salary_min != null && job.salary_min > 100000000) ||
      (job.salary_max != null && job.salary_max > 100000000) ||
      riskFlags.some((f) => f.severity === "HIGH");
    return {
      id: job.id, title: job.title, company: job.company_name, category: category?.name ?? "Uncategorized",
      location: [job.area, location?.name].filter(Boolean).join(", "),
      packageName: pkg?.code ?? "Unknown",
      paidAt: payment?.paid_at ?? null,
      paidAmount: payment?.amount_idr ?? null,
      contactName: submission?.contact_name ?? "",
      contactEmail: submission?.contact_email ?? "",
      contactPhone: submission?.contact_phone ?? "",
      description: job.description ?? "",
      riskFlags,
      isHighRisk,
    };
  });
  return (
    <AdminDashboardLayout>
      <AdminView pendingJobs={pendingJobs} />
    </AdminDashboardLayout>
  );
}
