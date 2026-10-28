import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AdminDashboardLayout from "../../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import JobReviewForm from "./JobReviewForm";
import type { JobBranch } from "@/types";

export const metadata: Metadata = {
  title: "Review Job — BaliKerja Admin",
  robots: { index: false, follow: false },
};

const toLines = (value: unknown): string => (Array.isArray(value) ? value.join("\n") : "");

/**
 * Admin-only review page for a single job (`/admin/jobs/[id]`).
 *
 * Purpose (§30): XLSX-imported jobs are created as DRAFT, so this page is where
 * an admin reviews one, fixes anything the import preview flagged, and publishes
 * it (see `saveAdminJobAction`). Static sibling routes (/admin/jobs/new,
 * /import, /export, /template) keep priority over this dynamic segment.
 */
export default async function AdminJobReviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("jobs");
  const { id } = await params;

  const [jobRes, catRes, typeRes, locRes, pkgRes] = await Promise.all([
    supabaseAdmin
      .from("jobs")
      .select(
        "id, slug, status, title, extra_titles, company_name, company_logo_url, poster_url, description, category_slugs, type_ids, location_ids, location_branches, area, responsibilities, requirements, benefits, skills, languages, salary_min, salary_max, salary_visible, experience, education, positions, work_mode, deadline, apply_whatsapp, apply_email, apply_url, created_at, updated_at, publication_end, job_categories(slug, name), job_types(name), job_locations(slug, name, areas), job_packages(code)"
      )
      .eq("id", id)
      .maybeSingle(),
    supabaseAdmin.from("job_categories").select("slug, name").eq("is_active", true).order("name"),
    supabaseAdmin.from("job_types").select("id, name").eq("is_active", true).order("name"),
    supabaseAdmin.from("job_locations").select("id, slug, name, areas").eq("is_active", true).order("name"),
    supabaseAdmin
      .from("job_packages")
      .select("code, price_idr, duration_days, featured_days, tier")
      .eq("is_active", true)
      .order("sort_order"),
  ]);

  if (jobRes.error) throw new Error(`JOB_LOAD_FAILED: ${jobRes.error.message}`);
  const job = jobRes.data;
  if (!job) notFound();

  const failed =
    (catRes.error ? "job_categories" : "") ||
    (typeRes.error ? "job_types" : "") ||
    (locRes.error ? "job_locations" : "") ||
    (pkgRes.error ? "job_packages" : "");
  if (failed) throw new Error(`ADMIN_TAXONOMY_LOAD_FAILED (${failed})`);

  const category = Array.isArray(job.job_categories) ? job.job_categories[0] : job.job_categories;
  const jobType = Array.isArray(job.job_types) ? job.job_types[0] : job.job_types;
  const location = Array.isArray(job.job_locations) ? job.job_locations[0] : job.job_locations;
  const pkg = Array.isArray(job.job_packages) ? job.job_packages[0] : job.job_packages;

  const typeMap = new Map((typeRes.data ?? []).map((t) => [t.id, t.name]));
  const resolvedTypeNames = (job.type_ids as string[] | null)?.map((tid) => typeMap.get(tid)).filter((n): n is string => Boolean(n));
  const selectedTypeNames = resolvedTypeNames && resolvedTypeNames.length > 0 ? resolvedTypeNames : (jobType?.name ? [jobType.name] : []);

  const locMap = new Map((locRes.data ?? []).map((l) => [l.id, l.name]));
  const resolvedLocNames = (job.location_ids as string[] | null)?.map((lid) => locMap.get(lid)).filter((n): n is string => Boolean(n));
  const selectedLocNames = resolvedLocNames && resolvedLocNames.length > 0 ? resolvedLocNames : (location?.name ? [location.name] : []);

  const rawBranches = job.location_branches as JobBranch[] | null;
  const selectedBranches = Array.isArray(rawBranches) && rawBranches.length > 0
    ? rawBranches
    : (location?.name ? [{ regency: location.name, area: job.area ?? "" }] : []);

  return (
    <AdminDashboardLayout>
      <JobReviewForm
        job={{
          id: job.id,
          slug: job.slug,
          status: job.status,
          title: job.title ?? "",
          extraTitles: (job.extra_titles ?? []) as string[],
          company: job.company_name ?? "",
          companyLogoUrl: job.company_logo_url ?? "",
          posterUrl: job.poster_url ?? "",
          description: job.description ?? "",
          categorySlug: category?.slug ?? "",
          categorySlugs: (job.category_slugs as string[] | null) ?? (category?.slug ? [category.slug] : []),
          type: jobType?.name ?? "",
          typeIds: selectedTypeNames,
          regency: location?.name ?? "",
          locationIds: selectedLocNames,
          branches: selectedBranches,
          area: job.area ?? "",
          packageCode: pkg?.code ?? "",
          salaryMin: job.salary_min === null || job.salary_min === undefined ? "" : String(job.salary_min),
          salaryMax: job.salary_max === null || job.salary_max === undefined ? "" : String(job.salary_max),
          salaryVisible: job.salary_visible !== false,
          experience: job.experience ?? "",
          education: job.education ?? "",
          positions: Number(job.positions ?? 1) || 1,
          workMode: job.work_mode ?? "onsite",
          deadline: job.deadline ? String(job.deadline).slice(0, 10) : "",
          applyWhatsapp: job.apply_whatsapp ?? "",
          applyEmail: job.apply_email ?? "",
          applyUrl: job.apply_url ?? "",
          responsibilities: toLines(job.responsibilities),
          requirements: toLines(job.requirements),
          benefits: toLines(job.benefits),
          skills: toLines(job.skills),
          languages: toLines(job.languages),
          createdAt: job.created_at,
          publicationEnd: job.publication_end,
        }}
        categories={(catRes.data ?? []).map((c) => ({ slug: c.slug, name: c.name }))}
        jobTypes={(typeRes.data ?? []).map((t) => t.name)}
        locations={(locRes.data ?? []).map((l) => ({ slug: l.slug, name: l.name, areas: l.areas ?? [] }))}
        packages={(pkgRes.data ?? []).map((p) => ({
          code: p.code,
          price: p.price_idr,
          durationDays: p.duration_days,
          featuredDays: p.featured_days,
          tier: p.tier,
        }))}
      />
    </AdminDashboardLayout>
  );
}
