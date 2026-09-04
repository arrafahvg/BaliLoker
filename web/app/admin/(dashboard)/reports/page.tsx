import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import ReportsList from "./ReportsList";

export const metadata: Metadata = {
  title: "Reports Management — BaliKerja Admin",
  robots: { index: false, follow: false },
};

interface ReportsPageProps {
  searchParams: Promise<{
    status?: string;
    reason?: string;
    search?: string;
    page?: string;
  }>;
}

const PAGE_SIZE = 20;
const VALID_STATUSES = ["OPEN", "REVIEWING", "RESOLVED", "DISMISSED"];

export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const { status, reason, search, page } = await searchParams;
  const currentStatus = status && VALID_STATUSES.includes(status) ? status : (status === "ALL" ? "ALL" : "OPEN");
  const currentPage = Math.max(1, parseInt(page || "1", 10) || 1);
  const offset = (currentPage - 1) * PAGE_SIZE;

  // 1. Fetch count metrics for tabs
  const [
    { count: openCount },
    { count: reviewingCount },
    { count: resolvedCount },
    { count: dismissedCount },
  ] = await Promise.all([
    supabaseAdmin.from("job_reports").select("id", { count: "exact", head: true }).eq("status", "OPEN"),
    supabaseAdmin.from("job_reports").select("id", { count: "exact", head: true }).eq("status", "REVIEWING"),
    supabaseAdmin.from("job_reports").select("id", { count: "exact", head: true }).eq("status", "RESOLVED"),
    supabaseAdmin.from("job_reports").select("id", { count: "exact", head: true }).eq("status", "DISMISSED"),
  ]);

  // 2. Query paginated reports
  let query = supabaseAdmin
    .from("job_reports")
    .select(
      `id, reason, details, reporter_contact, status, created_at, resolved_at, resolved_by,
       jobs(
         id, title, slug, company_name, area, status, publication_start, publication_end,
         job_categories(name), job_locations(name),
         job_submissions!job_submissions_job_id_fkey(contact_name, contact_email, contact_phone)
       )`,
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);

  if (currentStatus !== "ALL") {
    query = query.eq("status", currentStatus);
  }

  if (reason && reason.trim()) {
    query = query.eq("reason", reason.trim());
  }

  if (search && search.trim()) {
    // Search on job's title or company name
    query = query.or(`jobs.title.ilike.%${search.trim()}%,jobs.company_name.ilike.%${search.trim()}%`);
  }

  const { data, error, count } = await query;

  if (error) {
    throw new Error(`REPORTS_LOAD_FAILED: ${error.message}`);
  }

  // 3. Resolve admin names for resolved reports
  const resolvedByIds = Array.from(new Set((data ?? []).map((r) => r.resolved_by).filter(Boolean))) as string[];
  const adminMap: Record<string, { name: string; email: string }> = {};
  if (resolvedByIds.length > 0) {
    const { data: admins } = await supabaseAdmin
      .from("admins")
      .select("id, full_name, email")
      .in("id", resolvedByIds);
    if (admins) {
      for (const a of admins) {
        adminMap[a.id] = { name: a.full_name || a.email, email: a.email };
      }
    }
  }

  const reports = (data ?? []).map((report) => {
    const job = Array.isArray(report.jobs) ? report.jobs[0] : report.jobs;
    const category = job ? (Array.isArray(job.job_categories) ? job.job_categories[0] : job.job_categories) : null;
    const location = job ? (Array.isArray(job.job_locations) ? job.job_locations[0] : job.job_locations) : null;
    const submission = job ? (Array.isArray(job.job_submissions) ? job.job_submissions[0] : job.job_submissions) : null;
    const resolver = report.resolved_by ? adminMap[report.resolved_by] : null;

    return {
      id: report.id,
      reason: report.reason,
      details: report.details,
      reporterContact: report.reporter_contact,
      status: report.status,
      createdAt: report.created_at,
      resolvedAt: report.resolved_at,
      resolvedBy: resolver ? resolver.name : null,
      job: job
        ? {
            id: job.id,
            title: job.title,
            slug: job.slug,
            company: job.company_name,
            area: job.area,
            locationName: location?.name ?? "",
            categoryName: category?.name ?? "Uncategorized",
            status: job.status,
            publicationStart: job.publication_start,
            publicationEnd: job.publication_end,
            contactName: submission?.contact_name ?? "",
            contactEmail: submission?.contact_email ?? "",
            contactPhone: submission?.contact_phone ?? "",
          }
        : null,
    };
  });

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <AdminDashboardLayout>
      <ReportsList
        reports={reports}
        totalCount={count ?? 0}
        currentPage={currentPage}
        totalPages={totalPages}
        currentStatus={currentStatus}
        currentReason={reason ?? ""}
        currentSearch={search ?? ""}
        statusCounts={{
          open: openCount ?? 0,
          reviewing: reviewingCount ?? 0,
          resolved: resolvedCount ?? 0,
          dismissed: dismissedCount ?? 0,
        }}
      />
    </AdminDashboardLayout>
  );
}
