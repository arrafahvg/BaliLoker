import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import JobsList from "./JobsList";
import type { JobBranch } from "@/types";

export const metadata: Metadata = {
  title: "Job Management — BaliKerja Admin",
  robots: { index: false, follow: false },
};

interface JobsPageProps {
  searchParams: Promise<{
    status?: string;
    search?: string;
    page?: string;
  }>;
}

const PAGE_SIZE = 20;
const VALID_STATUSES = ["DRAFT", "PENDING_PAYMENT", "PENDING_REVIEW", "PUBLISHED", "REJECTED", "EXPIRED", "REMOVED"];

export default async function JobsPage({ searchParams }: JobsPageProps) {
  const { status, search, page } = await searchParams;
  const currentPage = Math.max(1, parseInt(page || "1", 10) || 1);
  const offset = (currentPage - 1) * PAGE_SIZE;

  let query = supabaseAdmin
    .from("jobs")
    .select(
      "id, title, extra_titles, slug, company_name, area, status, location_id, location_ids, location_branches, created_at, updated_at, publication_start, publication_end, featured_end, package_id, management_token, job_categories(name), job_locations(name), job_packages(code, tier)",
      { count: "exact" }
    )
    .order("updated_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);

  if (status && VALID_STATUSES.includes(status)) {
    query = query.eq("status", status);
  }

  if (search && search.trim()) {
    query = query.or(`title.ilike.%${search.trim()}%,company_name.ilike.%${search.trim()}%`);
  }

  const { data, error, count } = await query;

  if (error) throw new Error(`JOBS_LOAD_FAILED: ${error.message}`);
  const rows = data ?? [];
  const locationIds = [...new Set(rows.flatMap((job) => Array.isArray(job.location_ids) ? job.location_ids as string[] : []))];
  const { data: locationsData, error: locationsError } = locationIds.length
    ? await supabaseAdmin.from("job_locations").select("id, name").in("id", locationIds)
    : { data: [], error: null };
  if (locationsError) throw new Error(`JOBS_LOCATIONS_LOAD_FAILED: ${locationsError.message}`);
  const locationNamesById = new Map((locationsData ?? []).map((location) => [location.id, location.name]));

  // Draft count for the "waiting to be published" banner (independent of the
  // current filter/pagination so it is always visible on /admin/jobs).
  const { count: draftCount } = await supabaseAdmin
    .from("jobs")
    .select("id", { count: "exact", head: true })
    .eq("status", "DRAFT");

  // Open risk flags (§26) for the jobs on this page, batched in one query.
  const jobIds = rows.map((job) => job.id);
  const flagsByJob: Record<string, { count: number; high: boolean; label: string }> = {};
  if (jobIds.length > 0) {
    const { data: allFlags } = await supabaseAdmin
      .from("risk_flags")
      .select("job_id, flag, severity")
      .in("job_id", jobIds)
      .eq("resolved", false);
    for (const f of allFlags ?? []) {
      const entry = flagsByJob[f.job_id] ?? { count: 0, high: false, label: "" };
      entry.count += 1;
      entry.high = entry.high || f.severity === "HIGH";
      entry.label = entry.label ? `${entry.label}, ${f.flag}` : f.flag;
      flagsByJob[f.job_id] = entry;
    }
  }

  const jobs = rows.map((job) => {
    const category = Array.isArray(job.job_categories) ? job.job_categories[0] : job.job_categories;
    const location = Array.isArray(job.job_locations) ? job.job_locations[0] : job.job_locations;
    const pkg = Array.isArray(job.job_packages) ? job.job_packages[0] : job.job_packages;
    const branches = Array.isArray(job.location_branches) ? job.location_branches as JobBranch[] : [];
    const branchNames = branches
      .map((branch) => (branch.area ? `${branch.area}, ${branch.regency}` : branch.regency))
      .filter(Boolean);
    const resolvedLocationNames = (Array.isArray(job.location_ids) ? job.location_ids as string[] : [])
      .map((id) => locationNamesById.get(id))
      .filter((name): name is string => Boolean(name));
    const locationNames = branchNames.length
      ? branchNames
      : resolvedLocationNames.length
        ? resolvedLocationNames.map((name) => name === location?.name && job.area ? `${job.area}, ${name}` : name)
        : [location?.name ? [job.area, location.name].filter(Boolean).join(", ") : ""].filter(Boolean);
    return {
      id: job.id,
      title: job.title,
      /** All advertised roles, primary first (migration 025). */
      titles: [job.title, ...(Array.isArray(job.extra_titles) ? (job.extra_titles as string[]) : [])],
      slug: job.slug,
      company: job.company_name,
      category: category?.name ?? "Uncategorized",
      location: locationNames.join(" • "),
      status: job.status,
      packageCode: pkg?.code ?? "Unknown",
      tier: pkg?.tier ?? "normal",
      createdAt: job.created_at,
      updatedAt: job.updated_at,
      publishedAt: job.publication_start,
      expiresAt: job.publication_end,
      featuredEnd: job.featured_end,
      managementToken: job.management_token,
      riskFlagCount: flagsByJob[job.id]?.count ?? 0,
      riskHigh: flagsByJob[job.id]?.high ?? false,
      riskLabel: flagsByJob[job.id]?.label ?? "",
    };
  });

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <AdminDashboardLayout>
      <JobsList
        jobs={jobs}
        totalCount={count ?? 0}
        draftCount={draftCount ?? 0}
        currentPage={currentPage}
        totalPages={totalPages}
        currentStatus={status ?? ""}
        currentSearch={search ?? ""}
        validStatuses={VALID_STATUSES}
      />
    </AdminDashboardLayout>
  );
}
