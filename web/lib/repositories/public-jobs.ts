import "server-only";

import { createClient } from "@/lib/supabase/server";
import { companySlug, decodeSlugParam, legacyCompanySlug } from "@/lib/utils";
import { allTitles } from "@/lib/job-titles";
import type { Category, Job, Location } from "@/types";

type Relation<T> = T | T[] | null;

type PublicCompanyRow = {
  id: string;
  name: string;
  description: string;
  logo_url: string | null;
  website: string | null;
  instagram: string | null;
};

type PublicJobRow = {
  id: string; slug: string; status?: string; title: string; description: string; responsibilities: string[] | null;
  requirements: string[] | null; benefits: string[] | null; skills: string[] | null; languages: string[] | null;
  salary_min: number | null; salary_max: number | null; salary_visible: boolean; experience: string | null;
  education: string | null; positions: number; work_mode: Job["workMode"]; deadline: string | null;
  area: string; apply_whatsapp: string | null; apply_email: string | null; apply_url: string | null; apply_web: boolean;
  company_name: string; company_logo_url: string | null; publication_start: string | null; created_at: string;
  poster_url: string | null;
  extra_titles: string[] | null;
  category_slugs: string[] | null;
  /** Last day of the paid featured window. NULL = never featured (BASIC package). */
  featured_end: string | null;
  job_categories: Relation<{ slug: string; name: string }>;
  job_types: Relation<{ name: string }>;
  job_locations: Relation<{ slug: string; name: string; areas: string[] }>;
  job_packages: Relation<{ tier: Job["tier"] }>;
  companies: Relation<{ description: string; logo_url: string | null; website: string | null; instagram: string | null }>;
};

// The full job row projection for **detail pages** — includes every field
// (description, company relations) since a single row is served.
// For list pages (home, /jobs, /categories, /locations) use jobCardSelect instead.
const jobSelect = `id, slug, status, title, description, responsibilities, requirements, benefits, skills, languages,
  salary_min, salary_max, salary_visible, experience, education, positions, work_mode, deadline, area,
  apply_whatsapp, apply_email, apply_url, apply_web, company_name, company_logo_url, poster_url, extra_titles, publication_start, created_at, category_slugs, featured_end,
  job_categories(slug, name), job_types(name), job_locations(slug, name, areas), job_packages(tier),
  companies(description, logo_url, website, instagram)`;

// Lighter projection for list pages — drops the large text fields (description,
// responsibilities, benefits) that aren't used by card components and account
// for most of the per-row payload. Consumer components (JobCard, BrowseBy*,
// filter counts) only need meta fields.
// Safe to use everywhere a list or search result is rendered; detail pages
// (getPublishedJobBySlug, getCompanyPublicPage) keep the full select above.
const jobCardSelect = `id, slug, status, title,
  salary_min, salary_max, salary_visible, experience, education, positions, work_mode, deadline, area,
  apply_whatsapp, apply_web, company_name, company_logo_url, poster_url, extra_titles, publication_start, created_at, category_slugs, featured_end,
  job_categories(slug, name), job_types(name), job_locations(slug, name, areas), job_packages(tier),
  companies(logo_url, website, instagram)`;

// Safety cap for list-page queries — prevents unbounded RSC/HTML payload growth
// that causes Cloudflare Worker 1102 (resource limit exceeded).
const LIST_JOB_LIMIT = 400;
const SEARCH_JOB_LIMIT = 100;

function one<T>(value: Relation<T>): T | null {
  return Array.isArray(value) ? value[0] ?? null : value;
}

/**
 * The tier a job is DISPLAYED with, which is not always the tier it was BOUGHT
 * with.
 *
 * `job_packages.tier` records the purchase and stays forever, but a paid
 * featured window is finite: FEATURED buys 7-14 days of pinning, PREMIUM 30,
 * inside a (now 90-day) publication window. Reading the package tier directly
 * kept expired-featured jobs badged, pinned and on the homepage for the whole
 * 90 days - 5 published jobs were over-featured in production when this was
 * found. So prominence is derived from `featured_end > now` instead.
 *
 * A NULL `featured_end` means the package never included featuring (BASIC), so
 * it resolves to normal rather than being treated as "featured forever".
 * Verified against production first: no PUBLISHED non-normal row has a NULL
 * featured_end, so this never silently demotes a live listing.
 *
 * Comparing ISO timestamps is UTC, which is exactly what the timestamptz column
 * stores - equivalent to Bali time and free of timezone drift.
 */
function effectiveTier(purchasedTier: Job["tier"] | null | undefined, featuredEnd: string | null): Job["tier"] {
  if (!purchasedTier || purchasedTier === "normal") return "normal";
  if (!featuredEnd) return "normal";
  const end = Date.parse(featuredEnd);
  if (Number.isNaN(end)) return "normal";
  return end > Date.now() ? purchasedTier : "normal";
}
export function toPublicJob(row: PublicJobRow): Job {
  const category = one(row.job_categories);
  const type = one(row.job_types);
  const location = one(row.job_locations);
  const pkg = one(row.job_packages);
  const company = one(row.companies);
  const publishedAt = new Date(row.publication_start ?? row.created_at).getTime();
  const publishedDaysAgo = Math.max(0, Math.floor((Date.now() - publishedAt) / 86_400_000));
  return {
    id: row.id, slug: row.slug, title: row.title, company: row.company_name,
    /** All advertised roles, primary first — cards show every one of them. */
    titles: allTitles(row.title, row.extra_titles),
    logo: row.company_logo_url ?? company?.logo_url ?? "", categorySlug: row.category_slugs?.[0] ?? category?.slug ?? "",
    categorySlugs: row.category_slugs?.length ? row.category_slugs : (category?.slug ? [category.slug] : []),
    category: category?.name ?? "", type: type?.name ?? "", regency: location?.name ?? "", area: row.area,
    salaryMin: row.salary_min ?? 0, salaryMax: row.salary_max ?? 0, salaryVisible: row.salary_visible,
    experience: row.experience ?? "", education: row.education ?? "", positions: row.positions,
    workMode: row.work_mode, tier: effectiveTier(pkg?.tier, row.featured_end), publishedAt: row.publication_start ?? row.created_at, publishedDaysAgo, deadline: row.deadline ?? "",
    description: row.description ?? "", responsibilities: row.responsibilities ?? [], requirements: row.requirements ?? [],
    benefits: row.benefits ?? [], skills: row.skills ?? [], languages: row.languages ?? [],
    applyMethods: { whatsapp: row.apply_whatsapp ?? "", email: row.apply_email ?? "", url: row.apply_url ?? "", web: row.apply_web ?? false },
    companyDesc: company?.description ?? "", website: company?.website ?? "", instagram: company?.instagram ?? "",
    posterUrl: row.poster_url ?? "",
  };
}

async function publicClient() {
  return createClient();
}

export async function getPublishedJobs(options?: { limit?: number }): Promise<Job[]> {
  const supabase = await publicClient();
  const limit = options?.limit ?? LIST_JOB_LIMIT;
  const { data, error } = await supabase
    .from("jobs")
    .select(jobCardSelect)
    .eq("status", "PUBLISHED")
    // Strict chronological ordering for the homepage "Semua Lowongan" section:
    // published date DESC, ties broken by creation date DESC. Featured/Premium
    // pinning is intentionally NOT applied in this query — it stays client-side
    // on the /jobs listing where the spec calls for it.
    .order("publication_start", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`PUBLIC_JOBS_FAILED: ${error.message}`);
  return (data as unknown as PublicJobRow[]).map(toPublicJob);
}

/**
 * Full-text keyword search over published jobs (§72).
 * Uses the generated `search_vector` (title + description + company) with the
 * GIN index via PostgREST websearch syntax — supports multi-word queries,
 * quoted phrases, and OR.
 *
 * The generated column is built with `to_tsvector('simple', …)`, so the query
 * MUST use the same config: `websearch_to_tsquery('english', …)` (PostgREST's
 * default when no config is given) stems words ("Bartender" → "bartend"),
 * which never matches the unstemmed 'simple' lexemes ("bartender") and made
 * valid searches return zero rows. The `config: "simple"` option aligns the
 * two. An ILIKE substring fallback additionally runs when FTS errors OR
 * returns nothing (e.g. partial words like "Bartend", or a missing column).
 */
export async function searchPublishedJobs(q: string): Promise<Job[]> {
  const supabase = await publicClient();
  const trimmed = q.trim();
  if (!trimmed) return getPublishedJobs({ limit: SEARCH_JOB_LIMIT });

  const { data, error } = await supabase
    .from("jobs")
    .select(jobCardSelect)
    .eq("status", "PUBLISHED")
    .textSearch("search_vector", trimmed, { type: "websearch", config: "simple" })
    .order("publication_start", { ascending: false })
    .limit(SEARCH_JOB_LIMIT);

  if (!error && data && data.length > 0) {
    return (data as unknown as PublicJobRow[]).map(toPublicJob);
  }

  // Fallback: substring search when FTS errored (generated column / index
  // missing) OR matched nothing — keeps partial keywords working.
  const pattern = `%${trimmed.replace(/[%_]/g, "")}%`;
  const { data: fb, error: fbError } = await supabase
    .from("jobs")
    .select(jobCardSelect)
    .eq("status", "PUBLISHED")
    .or(`title.ilike.${pattern},company_name.ilike.${pattern},description.ilike.${pattern}`)
    .order("publication_start", { ascending: false })
    .limit(SEARCH_JOB_LIMIT);
  if (fbError) {
    if (error) throw new Error(`JOB_SEARCH_FAILED: ${error.message}`);
    throw new Error(`JOB_SEARCH_FALLBACK_FAILED: ${fbError.message}`);
  }
  return (fb as unknown as PublicJobRow[]).map(toPublicJob);
}

export async function getPublishedJobBySlug(
  slug: string
): Promise<{ job: Job | null; closed: boolean }> {
  const supabase = await publicClient();
  // Closed (EXPIRED) jobs stay reachable via direct link/old URLs and render
  // with a "job closed" state; they never appear in listings (§48).
  const { data, error } = await supabase
    .from("jobs")
    .select(jobSelect)
    .eq("slug", slug)
    .in("status", ["PUBLISHED", "EXPIRED"])
    .maybeSingle();
  if (error) throw new Error(`PUBLIC_JOB_FAILED: ${error.message}`);
  if (!data) return { job: null, closed: false };
  return { job: toPublicJob(data as unknown as PublicJobRow), closed: (data as unknown as PublicJobRow & { status?: string }).status === "EXPIRED" };
}

export async function getPublicCategories(): Promise<Category[]> {
  const supabase = await publicClient();
  const { data, error } = await supabase.from("job_categories").select("slug, name, name_en, icon").order("sort_order");
  if (error) throw new Error(`PUBLIC_CATEGORIES_FAILED: ${error.message}`);
  return (data ?? []) as Category[];
}

export async function getPublicLocations(): Promise<Location[]> {
  const supabase = await publicClient();
  const { data, error } = await supabase.from("job_locations").select("slug, name, areas").order("sort_order");
  if (error) throw new Error(`PUBLIC_LOCATIONS_FAILED: ${error.message}`);
  return (data ?? []) as Location[];
}

export async function getPublicJobTypes(): Promise<string[]> {
  const supabase = await publicClient();
  const { data, error } = await supabase.from("job_types").select("name").order("sort_order");
  if (error) throw new Error(`PUBLIC_JOB_TYPES_FAILED: ${error.message}`);
  return (data ?? []).map((item) => item.name);
}

// ---------------------------------------------------------------------------
// Public company pages (§57)
// ---------------------------------------------------------------------------

/**
 * List public (non-blacklisted) companies for the sitemap (§57). Slugs come from
 * the shared `companySlug()` helper so sitemap URLs, in-page links and
 * canonical/Open Graph URLs always agree (and never contain `&`, which is
 * invalid in XML `<loc>` values).
 */
export async function getPublicCompanySlugs(): Promise<{ name: string; slug: string }[]> {
  const supabase = await publicClient();
  const { data, error } = await supabase
    .from("companies")
    .select("name")
    .eq("is_blacklisted", false)
    .order("name", { ascending: true });
  if (error) throw new Error(`COMPANY_SLUGS_FAILED: ${error.message}`);
  return (data ?? []).map((row: { name: string }) => ({
    name: row.name,
    slug: companySlug(row.name),
  }));
}

/**
 * Resolve a `/companies/[slug]` URL segment to a company row.
 *
 * Slugs are lossy (an `&`, a comma or a " - " separator cannot be recovered by
 * reversing dashes), so after a cheap exact `name_normalized` lookup we fall back
 * to comparing the slug against both the canonical and the legacy slug of every
 * company name. That keeps URLs Google already indexed working while new links
 * use the canonical shape.
 */
async function resolveCompanyBySlug(slug: string): Promise<PublicCompanyRow | null> {
  const supabase = await publicClient();
  const decoded = decodeSlugParam(slug);
  const asName = decoded.replace(/-/g, " ").replace(/\s+/g, " ").trim();

  const { data: exact } = await supabase
    .from("companies")
    .select("id, name, description, logo_url, website, instagram")
    .eq("name_normalized", asName)
    .eq("is_blacklisted", false)
    .maybeSingle();
  if (exact) return exact as PublicCompanyRow;

  const { data: all } = await supabase
    .from("companies")
    .select("id, name, description, logo_url, website, instagram")
    .eq("is_blacklisted", false);
  const rows = (all ?? []) as PublicCompanyRow[];
  return (
    rows.find((row) => companySlug(row.name) === decoded || legacyCompanySlug(row.name) === decoded) ?? null
  );
}

/**
 * Public company page data. `canonicalSlug` lets the route redirect legacy or
 * non-canonical slugs to the single indexable URL.
 */
export async function getCompanyPublicPage(slug: string) {
  const supabase = await publicClient();
  const company = await resolveCompanyBySlug(slug);
  if (!company) return null;

  const { data: jobRows, error: jobsError } = await supabase
    .from("jobs")
    .select(jobSelect)
    .eq("status", "PUBLISHED")
    .eq("company_id", company.id)
    .order("publication_start", { ascending: false });
  if (jobsError) throw new Error(`COMPANY_JOBS_FAILED: ${jobsError.message}`);

  return {
    company,
    canonicalSlug: companySlug(company.name),
    jobs: (jobRows as unknown as PublicJobRow[]).map(toPublicJob),
  };
}
