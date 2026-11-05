import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { toPublicJob } from "@/lib/repositories/public-jobs";
import type { Job, JobBranch } from "@/types";

/**
 * The job a moderator wants to preview — read with the SERVICE ROLE, because
 * the listing is not published yet and the public RLS policies hide it.
 *
 * The row → `Job` mapping is NOT re-implemented here: `toPublicJob()` (the
 * same function the public job page uses) does it, so the preview can never
 * drift from the real page. Only two things are adjusted afterwards, both
 * because the job is not live yet:
 *
 *   1. `tier` — the public mapping derives prominence from `featured_end`,
 *      which is NULL until the job is approved, so a pending PREMIUM job
 *      would preview as a plain listing. Here the tier is taken from the
 *      package the employer paid for, which is what the job WILL show after
 *      approval (`approveJob` stamps the same window).
 *   2. `applyMethods`/dates are taken as they are — the employer submitted
 *      them and the admin reviews exactly those.
 */
type PreviewRow = Parameters<typeof toPublicJob>[0];

type PackageRow = { tier?: string; featured_days?: number };

const previewSelect = `
  id, slug, status, title, description, responsibilities, requirements, benefits, skills, languages,
  salary_min, salary_max, salary_visible, experience, education, positions, work_mode, deadline, area,
  apply_whatsapp, apply_email, apply_url, apply_web, company_name, company_logo_url, poster_url,
  extra_titles, publication_start, created_at, category_slugs, featured_end,
  type_ids, location_ids, location_branches,
  job_categories(slug, name), job_types(name), job_locations(slug, name, areas),
  job_packages(tier, featured_days),
  companies(description, logo_url, website, instagram)
`;

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function relationNames(
  value: { name: string } | { name: string }[] | null | undefined,
): string[] {
  const rows = Array.isArray(value) ? value : value ? [value] : [];
  return rows.map((row) => row.name).filter(Boolean);
}

/**
 * Loads one job of ANY status for the admin preview page.
 *
 * Returns null when the id does not exist. The caller is responsible for the
 * admin authorization check — this module only reads.
 */
export async function getJobForAdminPreview(id: string): Promise<Job | null> {
  const { data, error } = await supabaseAdmin
    .from("jobs")
    .select(previewSelect)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`ADMIN_JOB_PREVIEW_FAILED: ${error.message}`);
  if (!data) return null;

  const typeIds = Array.isArray(data.type_ids) ? (data.type_ids as string[]) : [];
  const locationIds = Array.isArray(data.location_ids) ? (data.location_ids as string[]) : [];
  const [typesResult, locationsResult] = await Promise.all([
    typeIds.length
      ? supabaseAdmin.from("job_types").select("id, name").in("id", typeIds)
      : Promise.resolve({ data: [], error: null }),
    locationIds.length
      ? supabaseAdmin.from("job_locations").select("id, name").in("id", locationIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (typesResult.error) throw new Error(`ADMIN_JOB_PREVIEW_TYPES_FAILED: ${typesResult.error.message}`);
  if (locationsResult.error) throw new Error(`ADMIN_JOB_PREVIEW_LOCATIONS_FAILED: ${locationsResult.error.message}`);

  const typeMap = new Map((typesResult.data ?? []).map((type) => [type.id, type.name]));
  const resolvedTypeNames = typeIds.map((id) => typeMap.get(id)).filter((name): name is string => Boolean(name));
  const typeNames = resolvedTypeNames.length ? resolvedTypeNames : relationNames(data.job_types);

  const branches = Array.isArray(data.location_branches) ? data.location_branches as JobBranch[] : [];
  const branchNames = branches
    .map((branch) => (branch.area ? `${branch.area}, ${branch.regency}` : branch.regency))
    .filter(Boolean);
  const locationMap = new Map((locationsResult.data ?? []).map((location) => [location.id, location.name]));
  const resolvedLocationNames = locationIds
    .map((id) => locationMap.get(id))
    .filter((name): name is string => Boolean(name));
  const locationNames = branchNames.length
    ? branchNames
    : resolvedLocationNames.length
      ? resolvedLocationNames
      : relationNames(data.job_locations);

  const job = toPublicJob(data as unknown as PreviewRow, { typeNames, locationNames });

  // Prominence of a pending job comes from the package that was paid for — the
  // public mapping cannot know it, because `featured_end` is only stamped
  // when the job is approved.
  const pkg = one((data as { job_packages?: PackageRow | PackageRow[] | null }).job_packages);
  const featuredDays = pkg?.featured_days ?? 0;
  const tier: Job["tier"] =
    pkg?.tier && pkg.tier !== "normal" && featuredDays > 0 ? (pkg.tier as Job["tier"]) : "normal";

  // A pending job has no `publication_start` yet: it is stamped the moment the
  // admin approves it. The preview therefore shows the job as it will be right
  // after publication ("posted less than an hour ago"), not the date the
  // employer submitted it — otherwise the preview would differ from the live
  // page on the one line a moderator is likely to check.
  const publicationStart = (data as { publication_start?: string | null }).publication_start ?? null;
  const publishedAt = publicationStart ?? new Date().toISOString();

  return { ...job, tier, publishedAt, publishedDaysAgo: 0 };
}
