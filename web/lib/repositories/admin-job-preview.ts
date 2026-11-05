import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { toPublicJob } from "@/lib/repositories/public-jobs";
import type { Job } from "@/types";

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
  type_ids, location_ids,
  job_categories(slug, name), job_types(name), job_locations(slug, name, areas),
  job_packages(tier, featured_days),
  companies(description, logo_url, website, instagram)
`;

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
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

  // Safe extraction - handle if job_types/job_locations are not arrays
  // (database may return single object, null, or undefined instead of array)
  function getJobNames(prop: { name: string }[] | { name: string } | null | undefined, isLocation: boolean = false): string[] {
    if (!prop) return [];
    if (Array.isArray(prop)) return prop.map((item: { name: string }) => item.name);
    // Single object case
    return prop.name ? [prop.name] : [];
  }

  const typeNames = getJobNames(data.job_types),
    locationNames = getJobNames(data.job_locations, true);

  const job = toPublicJob(data as unknown as PreviewRow, {
    typeNames,
    locationNames,
  });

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
