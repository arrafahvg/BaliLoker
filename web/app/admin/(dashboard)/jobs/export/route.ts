import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import { JOB_XLSX_MAX_EXPORT_ROWS, buildJobsExportWorkbook, type JobExportRow } from "@/lib/admin/jobs-xlsx";

/**
 * GET /admin/jobs/export?status=&search= — download filtered jobs as .xlsx.
 *
 * Same filter semantics as the /admin/jobs page (status + title/company
 * search) but without pagination (capped). Admin-only (SUPER_ADMIN / ADMIN
 * via requireAdmin("jobs")). Columns match the import template so an export
 * can be edited and re-imported; trailing slug/status/publication_end are
 * read-only and ignored on import.
 */
export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requireAdmin("jobs");
  } catch {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const url = new URL(request.url);
  const status = (url.searchParams.get("status") ?? "").trim();
  const search = (url.searchParams.get("search") ?? "").trim();
  const VALID = ["DRAFT", "PENDING_PAYMENT", "PENDING_REVIEW", "PUBLISHED", "REJECTED", "EXPIRED", "REMOVED"];

  let query = supabaseAdmin
    .from("jobs")
    .select(
      "title, extra_titles, slug, company_name, area, status, description, responsibilities, requirements, benefits, skills, languages, salary_min, salary_max, salary_visible, experience, education, positions, work_mode, deadline, apply_whatsapp, apply_email, apply_url, publication_end, job_categories(slug), job_locations(slug), job_types(name), job_packages(code)",
    )
    .order("updated_at", { ascending: false })
    .limit(JOB_XLSX_MAX_EXPORT_ROWS);

  if (status && VALID.includes(status)) query = query.eq("status", status);
  if (search) query = query.or(`title.ilike.%${search}%,company_name.ilike.%${search}%`);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "EXPORT_FAILED" }, { status: 500 });

  const rows: JobExportRow[] = (data ?? []).map((j) => {
    const cat = Array.isArray(j.job_categories) ? j.job_categories[0] : j.job_categories;
    const loc = Array.isArray(j.job_locations) ? j.job_locations[0] : j.job_locations;
    const typ = Array.isArray(j.job_types) ? j.job_types[0] : j.job_types;
    const pkg = Array.isArray(j.job_packages) ? j.job_packages[0] : j.job_packages;
    return {
      title: String(j.title ?? ""),
      extraTitles: Array.isArray(j.extra_titles) ? (j.extra_titles as string[]) : [],
      company: String(j.company_name ?? ""),
      description: String(j.description ?? ""),
      categorySlug: String((cat as { slug?: string } | null)?.slug ?? ""),
      type: String((typ as { name?: string } | null)?.name ?? ""),
      regency: String((loc as { slug?: string } | null)?.slug ?? ""),
      area: String(j.area ?? ""),
      packageCode: String((pkg as { code?: string } | null)?.code ?? ""),
      salaryMin: (j.salary_min as number | null) ?? null,
      salaryMax: (j.salary_max as number | null) ?? null,
      salaryVisible: j.salary_visible !== false,
      experience: (j.experience as string | null) ?? null,
      education: (j.education as string | null) ?? null,
      positions: Number(j.positions ?? 1) || 1,
      workMode: String(j.work_mode ?? "onsite"),
      deadline: (j.deadline as string | null) ?? null,
      applyWhatsapp: (j.apply_whatsapp as string | null) ?? null,
      applyEmail: (j.apply_email as string | null) ?? null,
      applyUrl: (j.apply_url as string | null) ?? null,
      responsibilities: Array.isArray(j.responsibilities) ? j.responsibilities : [],
      requirements: Array.isArray(j.requirements) ? j.requirements : [],
      benefits: Array.isArray(j.benefits) ? j.benefits : [],
      skills: Array.isArray(j.skills) ? j.skills : [],
      languages: Array.isArray(j.languages) ? j.languages : [],
      slug: String(j.slug ?? ""),
      status: String(j.status ?? ""),
      publication_end: (j.publication_end as string | null) ?? null,
    };
  });

  const buf = buildJobsExportWorkbook(rows);
  const stamp = new Date().toISOString().slice(0, 10);
  const name = `jobs-${status || "all"}-${stamp}.xlsx`;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
    },
  });
}
