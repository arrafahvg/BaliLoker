import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient, createPublicReadClient } from "@/lib/supabase/server";
import { companySlug, decodeSlugParam, legacyCompanySlug } from "@/lib/utils";
import { allTitles } from "@/lib/job-titles";
import type { Category, Job, JobBranch, Location } from "@/types";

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
  type_ids: string[] | null;
  location_ids: string[] | null;
  location_branches: JobBranch[] | null;
  /** Last day of the paid featured window. NULL = never featured (BASIC package). */
  featured_end: string | null;
  job_categories: Relation<{ slug?: string; name?: string }>;
  job_types: Relation<{ name?: string }>;
  job_locations: Relation<{ slug?: string; name?: string; areas?: string[] }>;
  job_packages: Relation<{ tier?: Job["tier"] }>;
  companies: Relation<{ description?: string | null; logo_url?: string | null; website?: string | null; instagram?: string | null }>;
};

// The full job row projection for **detail pages** — includes every field
// (description, company relations) since a single row is served.
// For list pages (home, /jobs, /categories, /locations) use jobCardSelect instead.
const jobSelect = `id, slug, status, title, description, responsibilities, requirements, benefits, skills, languages,
  salary_min, salary_max, salary_visible, experience, education, positions, work_mode, deadline, area,
  apply_whatsapp, apply_email, apply_url, apply_web, company_name, company_logo_url, poster_url, extra_titles, publication_start, created_at, category_slugs, featured_end,
  job_categories(slug, name), job_types(name), job_locations(slug, name, areas), job_packages(tier),
  type_ids, location_ids, location_branches,
  companies(description, logo_url, website, instagram)`;

// Lighter projection for list pages — drops the large text fields (description,
// responsibilities, benefits) that aren't used by card components and account
// for most of the per-row payload. Consumer components (JobCard, BrowseBy*,
// filter counts) only need meta fields.
//
// The embedded columns are also trimmed to what list consumers actually read:
//   - `job_locations(name)`      — the card shows the regency name; the
//                                  `areas` array is only needed by the location
//                                  filter, which uses the standalone
//                                  `getPublicLocations()` list, not this embed.
//   - `companies(logo_url)`       — only the logo falls back to the company
//                                  row; description/website/instagram are
//                                  rendered on the detail page, which uses
//                                  the full `jobSelect` above.
// Safe to use everywhere a list or search result is rendered; detail pages
// (getPublishedJobBySlug, getCompanyPublicPage) keep the full select above.
const jobCardSelect = `id, slug, title,
  salary_min, salary_max, salary_visible, experience, education, positions, work_mode, deadline, area,
  apply_whatsapp, apply_web, company_name, company_logo_url, extra_titles, publication_start, created_at, category_slugs, featured_end, skills,
  job_categories(slug, name), job_types(name), job_locations(slug, name), job_packages(tier),
  type_ids, location_ids, location_branches,
  companies(logo_url)`;

// Safety cap for list-page queries — prevents unbounded RSC/HTML payload growth
// that causes Cloudflare Worker 1102 (resource limit exceeded).
const LIST_JOB_LIMIT = 400;

/**
 * The same card projection but with `job_packages` joined as INNER.
 *
 * PostgREST can only filter on an embedded resource's column when that
 * resource takes part in the join, and `!inner` is what makes it part of it.
 * Used by the featured/premium queries, which filter on `job_packages.tier`.
 */
const jobCardSelectInnerPackage = jobCardSelect.replace(
  "job_packages(tier)",
  "job_packages!inner(tier)",
);

function one<T>(value: Relation<T>): T | null {
  return Array.isArray(value) ? value[0] ?? null : value;
}

/**
 * The effective category set of a job — the same rule `toPublicJob()` applies
 * to the `categorySlugs` field.
 *
 * `category_slugs` (migration 026) holds the complete set of categories a job
 * advertises. The legacy `category_id` relation is the fallback for rows
 * written before that column existed: those rows have an empty array, and the
 * single primary category stands in for the set.
 *
 * Every query that replaces a JavaScript category filter with a database one
 * MUST use this same rule, otherwise the counts and the lists drift apart.
 */
function effectiveCategorySlugs(row: {
  category_slugs: string[] | null;
  job_categories: Relation<{ slug?: string }>;
}): string[] {
  if (row.category_slugs?.length) return row.category_slugs;
  const category = one(row.job_categories);
  return category?.slug ? [category.slug] : [];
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
export function toPublicJob(
  row: PublicJobRow,
  opts?: { typeNames?: string[]; locationNames?: string[] },
): Job {
  const category = one(row.job_categories);
  const type = one(row.job_types);
  const location = one(row.job_locations);
  const pkg = one(row.job_packages);
  const company = one(row.companies);
  const publishedAt = new Date(row.publication_start ?? row.created_at).getTime();
  const publishedDaysAgo = Math.max(0, Math.floor((Date.now() - publishedAt) / 86_400_000));
  const branches = (row.location_branches as JobBranch[] | null) ?? [];
  return {
    id: row.id, slug: row.slug, title: row.title, company: row.company_name,
    /** All advertised roles, primary first — cards show every one of them. */
    titles: allTitles(row.title, row.extra_titles),
    logo: row.company_logo_url ?? company?.logo_url ?? "", categorySlug: row.category_slugs?.[0] ?? category?.slug ?? "",
    categorySlugs: row.category_slugs?.length ? row.category_slugs : (category?.slug ? [category.slug] : []),
    category: category?.name ?? "", type: type?.name ?? "", regency: location?.name ?? "", area: row.area,
    typeIds: row.type_ids ?? [], locationIds: row.location_ids ?? [],
    typeNames: opts?.typeNames ?? [],
    locationNames: opts?.locationNames ?? [],
    branches,
    locationCount: branches.length || row.location_ids?.length || (location?.name ? 1 : 0),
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

/**
 * The homepage "Lowongan Unggulan" (featured) row — the live paid placements
 * only, newest first.
 *
 * The homepage used to receive ALL published jobs (up to 400 rows, 4 JOINs
 * each) and then pick the featured ones in JavaScript. That is the single
 * biggest CPU cost on the site: the home render is the one that reproduced
 * Cloudflare Error 1102, and it only ever displays 6 cards.
 *
 * The tier lives on `job_packages` while the paid window lives on
 * `jobs.featured_end`, so the query needs BOTH:
 *   - `featured_end > now()` — the paid window is still open (mirrors
 *     `effectiveTier()`), and
 *   - `job_packages.tier in (premium, featured)` — the package was actually
 *     paid for, so a BASIC job with a stray `featured_end` is not promoted.
 *
 * Both conditions are required: `featured_end` alone would promote a BASIC
 * row, and the tier alone would resurrect an expired placement.
 */
async function fetchFeaturedJobs(limit = 6): Promise<Job[]> {
  const supabase = createPublicReadClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(jobCardSelectInnerPackage)
    .eq("status", "PUBLISHED")
    .gt("featured_end", new Date().toISOString())
    .in("job_packages.tier", ["premium", "featured"])
    // The homepage shows premium placements above featured ones, then newest
    // first inside each group. `job_packages(tier)` DESC orders "premium"
    // before "featured" ("p" > "f"), which is exactly that grouping.
    .order("job_packages(tier)", { ascending: false })
    .order("publication_start", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`PUBLIC_FEATURED_JOBS_FAILED: ${error.message}`);
  return (data as unknown as PublicJobRow[]).map((row) => toPublicJob(row));
}

/** Cached for 120s — featured placements change only when an admin edits a job. */
const getCachedFeaturedJobs = unstable_cache(
  fetchFeaturedJobs,
  ["public-featured-jobs-v1"],
  { revalidate: 120 }
);

export async function getFeaturedJobs(limit = 6): Promise<Job[]> {
  return getCachedFeaturedJobs(limit);
}

async function fetchLatestJobs(limit = 9): Promise<Job[]> {
  const supabase = createPublicReadClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(jobCardSelect)
    .eq("status", "PUBLISHED")
    .order("publication_start", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`PUBLIC_LATEST_JOBS_FAILED: ${error.message}`);
  return (data as unknown as PublicJobRow[]).map((row) => toPublicJob(row));
}

/** Cached for 60s — the newest jobs row changes as new jobs are published. */
const getCachedLatestJobs = unstable_cache(
  fetchLatestJobs,
  ["public-latest-jobs-v1"],
  { revalidate: 60 }
);

export async function getLatestJobs(limit = 9): Promise<Job[]> {
  return getCachedLatestJobs(limit);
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
  return (data as unknown as PublicJobRow[]).map((row) => toPublicJob(row));
}

/**
 * The filters the /jobs page can apply, and the result of a search.
 *
 * Every multi-select filter is an array: the filter panel lets a visitor
 * pick several values at once, and the database does the matching.
 */
export interface JobSearchFilters {
  /** The raw search box value. Comma-separated keywords are OR-ed. */
  keyword?: string;
  /** Location slugs (the regency). */
  locations?: string[];
  /** Area names within the selected location(s). */
  areas?: string[];
  /** Category slugs. */
  categories?: string[];
  /** Job type names. */
  types?: string[];
  workModes?: string[];
  experience?: string[];
  education?: string[];
  /** Only placements whose paid window is still open. */
  featuredOnly?: boolean;
  sort?: "recommended" | "newest" | "salary_high" | "salary_low";
}

export interface JobSearchResult {
  jobs: Job[];
  /** Total number of matches, not the size of this page. */
  total: number;
}

/** The row shape the `search_jobs` RPC returns (a flat projection). */
type SearchJobRow = {
  id: string;
  slug: string;
  title: string;
  extra_titles: string[] | null;
  company_name: string;
  company_logo_url: string | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_visible: boolean;
  experience: string | null;
  education: string | null;
  positions: number;
  work_mode: Job["workMode"];
  deadline: string | null;
  area: string;
  apply_whatsapp: string | null;
  apply_web: boolean;
  publication_start: string | null;
  created_at: string;
  category_slugs: string[] | null;
  skills: string[] | null;
  featured_end: string | null;
  package_tier: string | null;
  category_name: string | null;
  category_slug: string | null;
  type_name: string | null;
  location_name: string | null;
  type_ids: string[] | null;
  location_ids: string[] | null;
  type_names: string[] | null;
  location_names: string[] | null;
  branch_count: number;
  total_count: number;
};

/**
 * Maps an RPC row to the public `Job` shape.
 *
 * The RPC returns a flat projection (the joined names are columns, not
 * embedded relations), so it cannot reuse `toPublicJob()`, which expects
 * PostgREST's nested shape. Both must agree on the tier rule and the title
 * list, so both call the same helpers.
 */
function toPublicSearchJob(row: SearchJobRow): Job {
  const publishedAt = new Date(row.publication_start ?? row.created_at).getTime();
  const publishedDaysAgo = Math.max(0, Math.floor((Date.now() - publishedAt) / 86_400_000));
  const categorySlugs = row.category_slugs?.length
    ? row.category_slugs
    : row.category_slug
      ? [row.category_slug]
      : [];
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    /** All advertised roles, primary first — cards show every one of them. */
    titles: allTitles(row.title, row.extra_titles),
    company: row.company_name,
    logo: row.company_logo_url ?? "",
    categorySlug: categorySlugs[0] ?? row.category_slug ?? "",
    categorySlugs,
    category: row.category_name ?? "",
    type: row.type_name ?? "",
    regency: row.location_name ?? "",
    area: row.area,
    typeIds: row.type_ids ?? [],
    locationIds: row.location_ids ?? [],
    typeNames: row.type_names ?? [],
    locationNames: row.location_names ?? [],
    locationCount: row.branch_count,
    salaryMin: row.salary_min ?? 0,
    salaryMax: row.salary_max ?? 0,
    salaryVisible: row.salary_visible,
    experience: row.experience ?? "",
    education: row.education ?? "",
    positions: row.positions,
    workMode: row.work_mode,
    tier: effectiveTier(row.package_tier as Job["tier"] | null, row.featured_end),
    publishedAt: row.publication_start ?? row.created_at,
    publishedDaysAgo,
    deadline: row.deadline ?? "",
    // The list projection does not carry the long-form text; the detail page
    // reads those from `getPublishedJobBySlug()`.
    description: "",
    responsibilities: [],
    requirements: [],
    benefits: [],
    skills: row.skills ?? [],
    languages: [],
    applyMethods: {
      whatsapp: row.apply_whatsapp ?? "",
      email: "",
      url: "",
      web: row.apply_web,
    },
    companyDesc: "",
    website: "",
    instagram: "",
    posterUrl: "",
  };
}

/**
 * True when PostgREST could not find the function.
 *
 * PostgREST reports a missing RPC as PGRST202 (unknown to the schema cache)
 * or 42883 (undefined function), depending on the state of its cache.
 */
function isMissingFunction(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "PGRST202" || error.code === "42883") return true;
  return /could not find the function|does not exist/i.test(error.message ?? "");
}

/**
 * The fallback search, used until migration 035 has been applied to the
 * database.
 *
 * It reproduces the behaviour of `public.search_jobs` closely enough that
 * deploying the application BEFORE the migration does not break the search:
 * the keyword, the filters, the ranking and the pagination all still work,
 * they are just applied in JavaScript instead of in SQL.
 *
 * It is a DEPLOYMENT-ORDER safety net, not a second implementation to keep:
 * once migration 035 is applied everywhere this function and its call site can
 * be deleted.
 */
async function searchJobsFallback(
  filters: JobSearchFilters,
  limit: number,
  offset: number,
): Promise<JobSearchResult> {
  const supabase = await publicClient();

  // Comma-separated keywords are OR-ed, exactly like the RPC does.
  const terms = (filters.keyword ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  // A fresh builder per query: a PostgREST builder is MUTABLE, so
  // reusing one for several keywords would let the last filter overwrite the
  // others.
  const baseQuery = () =>
    supabase.from("jobs").select(jobCardSelect).eq("status", "PUBLISHED");

  let rows: PublicJobRow[];
  if (terms.length === 0) {
    const { data } = await baseQuery()
      .order("publication_start", { ascending: false })
      .limit(LIST_JOB_LIMIT);
    rows = (data ?? []) as PublicJobRow[];
  } else {
    // One FTS query per keyword, merged. `config: "simple"` matches the
    // stored vector; the default ('english') stems the words and would match
    // nothing.
    const results = await Promise.all(
      terms.map((term) =>
        baseQuery()
          .textSearch("search_vector", term, { type: "websearch", config: "simple" })
          .order("publication_start", { ascending: false })
          .limit(LIST_JOB_LIMIT),
      ),
    );
    const seen = new Set<string>();
    rows = [];
    for (const r of results) {
      for (const row of (r.data ?? []) as PublicJobRow[]) {
        if (!seen.has(row.id)) {
          seen.add(row.id);
          rows.push(row);
        }
      }
    }
  }

  const filtered = rows.filter((row) => matchesJobFilters(row, filters));

  const sorted = sortJobRows(filtered, filters.sort ?? "recommended");
  return {
    jobs: sorted.slice(offset, offset + limit).map((row) => toPublicJob(row)),
    total: sorted.length,
  };
}

/** Applies the page's filters to a legacy projection row. */
function matchesJobFilters(row: PublicJobRow, filters: JobSearchFilters): boolean {
  const location = one(row.job_locations);
  const category = one(row.job_categories);
  const type = one(row.job_types);

  if (filters.locations?.length) {
    const locationSlug = location?.slug ?? "";
    const wanted = new Set(filters.locations.map((f) => f.toLowerCase()));
    // Primary FK, extra location_ids (resolved via branch names), or area shortcut.
    const inLocation =
      wanted.has(locationSlug.toLowerCase()) ||
      (row.location_branches?.some((b) => wanted.has((b.regency ?? "").toLowerCase())) ?? false) ||
      (filters.areas?.length ? filters.areas.includes(row.area) : false);
    if (!inLocation) return false;
  }
  if (filters.areas?.length) {
    const wantedAreas = new Set(filters.areas);
    const inArea =
      wantedAreas.has(row.area) ||
      (row.location_branches?.some((b) => wantedAreas.has(b.area ?? "")) ?? false);
    if (!inArea) return false;
  }
  if (filters.categories?.length) {
    const slugs = row.category_slugs?.length ? row.category_slugs : category?.slug ? [category.slug] : [];
    if (!slugs.some((s) => filters.categories!.includes(s))) return false;
  }
  if (filters.types?.length) {
    const wanted = new Set(filters.types.map((f) => f.toLowerCase()));
    const primary = (type?.name ?? "").toLowerCase();
    if (!wanted.has(primary)) return false;
  }
  if (filters.workModes?.length && !filters.workModes.includes(row.work_mode)) return false;
  if (filters.experience?.length && !filters.experience.includes(row.experience ?? "")) return false;
  if (filters.education?.length && !filters.education.includes(row.education ?? "")) return false;
  if (filters.featuredOnly) {
    const pkg = one(row.job_packages);
    if (!pkg?.tier || !["premium", "featured"].includes(pkg.tier)) return false;
    if (!row.featured_end || Date.parse(row.featured_end) <= Date.now()) return false;
  }
  return true;
}

/** Orders the rows the way the RPC does. */
function sortJobRows(rows: PublicJobRow[], sort: JobSearchFilters["sort"]): PublicJobRow[] {
  const tierOf = (row: PublicJobRow) => {
    const pkg = one(row.job_packages);
    return effectiveTier(pkg?.tier, row.featured_end);
  };
  const publishedOf = (row: PublicJobRow) =>
    new Date(row.publication_start ?? row.created_at).getTime();

  const sorted = [...rows];
  if (sort === "newest") {
    sorted.sort((a, b) => publishedOf(b) - publishedOf(a));
  } else if (sort === "salary_high") {
    sorted.sort((a, b) => (b.salary_max ?? 0) - (a.salary_max ?? 0));
  } else if (sort === "salary_low") {
    sorted.sort(
      (a, b) => (a.salary_min ?? 2147483647) - (b.salary_min ?? 2147483647),
    );
  } else {
    // "Recommended": live paid placements first, then newest.
    const rank = (row: PublicJobRow) => {
      const tier = tierOf(row);
      return tier === "premium" ? 0 : tier === "featured" ? 1 : 2;
    };
    sorted.sort((a, b) => rank(a) - rank(b) || publishedOf(b) - publishedOf(a));
  }
  return sorted;
}

/**
 * Full-text keyword search over published jobs (§72), with the filtering,
 * the ranking and the pagination done by the database.
 *
 * `public.search_jobs` (migration 035) does the whole job in ONE round trip:
 * it matches the keyword against the `simple` tsvector, applies the filters,
 * ranks the matches by relevance and returns the requested page together with
 * the total number of matches.
 *
 * Two properties of that function matter here:
 *
 *  - It uses the SAME text-search configuration as the stored vector
 *    (`simple`). The vector is built with `to_tsvector('simple', …)`, so a
 *    query in any other configuration ('english' stems "bartender" to
 *    "bartend") matches nothing.
 *  - It is SECURITY INVOKER, so the existing RLS policy
 *    (`status = 'PUBLISHED' and publication_end > now()`) decides what is
 *    visible. An unpublished or expired job can never be returned.
 *
 * The keyword is passed as a VALUE, never interpolated into a filter
 * string, so a keyword containing a comma, a quote or a tsquery operator
 * cannot break out of the query. `websearch_to_tsquery` never raises: it
 * ignores what it cannot parse, so a malformed keyword yields no results
 * rather than a server error.
 */
export async function searchJobs(
  filters: JobSearchFilters,
  options: { limit?: number; offset?: number } = {},
): Promise<JobSearchResult> {
  const supabase = await publicClient();
  const limit = options.limit ?? 24;
  const offset = options.offset ?? 0;

  const { data, error } = await supabase.rpc("search_jobs", {
    p_keyword: filters.keyword?.trim() || null,
    p_locations: filters.locations?.length ? filters.locations : null,
    p_areas: filters.areas?.length ? filters.areas : null,
    p_categories: filters.categories?.length ? filters.categories : null,
    p_types: filters.types?.length ? filters.types : null,
    p_work_modes: filters.workModes?.length ? filters.workModes : null,
    p_experience: filters.experience?.length ? filters.experience : null,
    p_education: filters.education?.length ? filters.education : null,
    p_featured: filters.featuredOnly ?? false,
    p_sort: filters.sort ?? "recommended",
    p_limit: limit,
    p_offset: offset,
  });

  if (error || !data) {
    // The RPC is missing when migration 035 has not been applied to the
    // database yet. That is a DEPLOYMENT ORDER problem, not a code problem:
    // the function must exist before the app starts calling it.
    //
    // Until it does, fall back to the plain published-jobs list so the page
    // still renders. This keeps the two deploys independent in either order
    // and can be deleted once 035 is applied everywhere.
    if (isMissingFunction(error)) {
      console.error(
        "[public-jobs] public.search_jobs is missing - apply migration 035 " +
          "(supabase/migrations/035_search_jobs_rpc.sql) to the database.",
      );
      return searchJobsFallback(filters, limit, offset);
    }
    // Any other failure is a USER problem, not a server one: the page must
    // still render (with no results) instead of blowing up into the error
    // view.
    console.error("[public-jobs] job search failed:", error?.message);
    return { jobs: [], total: 0 };
  }

  const rows = data as unknown as SearchJobRow[];
  if (rows.length === 0) {
    // The page is empty. Either the result set is empty, or the page number is
    // past the end of it. `count(*) over ()` can only travel on a row, so the
    // total is unknown here — ask for a single row to find out. Without this
    // the page would say "0 jobs" for a keyword that matched 11.
    const total = await countMatches(supabase, filters);
    return { jobs: [], total };
  }
  return { jobs: rows.map(toPublicSearchJob), total: Number(rows[0].total_count) };
}

/**
 * The number of jobs matching the filters.
 *
 * Only used when the requested page is empty, so that the "N jobs" count
 * stays correct even for a page number past the end of the result set.
 */
async function countMatches(
  supabase: Awaited<ReturnType<typeof publicClient>>,
  filters: JobSearchFilters,
): Promise<number> {
  const { data } = await supabase.rpc("search_jobs", {
    p_keyword: filters.keyword?.trim() || null,
    p_locations: filters.locations?.length ? filters.locations : null,
    p_areas: filters.areas?.length ? filters.areas : null,
    p_categories: filters.categories?.length ? filters.categories : null,
    p_types: filters.types?.length ? filters.types : null,
    p_work_modes: filters.workModes?.length ? filters.workModes : null,
    p_experience: filters.experience?.length ? filters.experience : null,
    p_education: filters.education?.length ? filters.education : null,
    p_featured: filters.featuredOnly ?? false,
    p_sort: filters.sort ?? "recommended",
    p_limit: 1,
    p_offset: 0,
  });
  const rows = (data ?? []) as unknown as SearchJobRow[];
  return rows.length > 0 ? Number(rows[0].total_count) : 0;
}

async function fetchPublishedJobBySlug(
  slug: string
): Promise<{ job: Job | null; closed: boolean }> {
  const supabase = await publicClient();
  // Fetch job data plus all job types in parallel so we can
  // map type_ids to their names for display.
  const [jobResult, typesResult] = await Promise.all([
    supabase
      .from("jobs")
      .select(jobSelect)
      .eq("slug", slug)
      .in("status", ["PUBLISHED", "EXPIRED"])
      .maybeSingle(),
    supabase.from("job_types").select("id, name"),
  ]);
  if (jobResult.error) throw new Error(`PUBLIC_JOB_FAILED: ${jobResult.error.message}`);
  if (!jobResult.data) return { job: null, closed: false };

  const jobData = jobResult.data as unknown as PublicJobRow;
  const typeMap = new Map(
    (typesResult.data ?? []).map(
      (t: { id: string; name: string }) => [t.id, t.name] as [string, string],
    ),
  );
  const typeNames = (jobData.type_ids ?? [])
    .map((id) => typeMap.get(id))
    .filter((id): id is string => id !== undefined);
  // Build location names as "area, regency" from location_branches
  const locationNames = (jobData.location_branches ?? [])
    .map((b: JobBranch) => (b.area ? `${b.area}, ${b.regency}` : b.regency))
    .filter(Boolean);

  return {
    job: toPublicJob(jobData, { typeNames, locationNames }),
    closed: jobData.status === "EXPIRED",
  };
}

/**
 * The job for one slug, memoised for the lifetime of a single request.
 *
 * `/jobs/[slug]` asks for the job TWICE per request: once in
 * `generateMetadata()` (for the title/description) and once in the page body
 * (for the listing). Without this, every job page view ran the query — and
 * its five JOINs — twice.
 *
 * React's `cache()` memoises per request, so the second caller gets the first
 * caller's result. It is the mechanism Next.js documents for exactly this
 * ("fetch requests inside generateMetadata are automatically memoized ...
 * React cache can be used if fetch is unavailable"). It is NOT a persistent
 * cache: a new request re-runs the query, so a freshly published job still
 * appears immediately.
 */
export const getPublishedJobBySlug = cache(fetchPublishedJobBySlug);

/**
 * Related jobs for /jobs/[slug] — fetched with a **targeted DB query** instead
 * of pulling all published rows and filtering in JS.
 *
 * The old approach (`getPublishedJobs().filter(...)`) fetched up to 400 rows
 * with 5 JOINs each, mapped every one through `toPublicJob()`, then threw most
 * away — a CPU budget disaster on the Workers Free plan (intermittent Error
 * 1102). This pushes the category overlap filter into the Supabase query and
 * returns at most `limit` rows, cutting CPU by ~95% on the most-visited route.
 *
 * Uses the `overlaps` PostgREST filter on `category_slugs` (a `text[]` column,
 * index-backed). Falls back to an empty array when the current job has no
 * categories rather than sending a vacuous filter that would return nothing
 * useful anyway.
 */
export async function getRelatedJobs(
  jobId: string,
  categorySlugs: string[],
  limit = 6,
): Promise<Job[]> {
  if (categorySlugs.length === 0) return [];
  const supabase = await publicClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(jobCardSelect)
    .eq("status", "PUBLISHED")
    .neq("id", jobId)
    .overlaps("category_slugs", categorySlugs)
    .order("publication_start", { ascending: false })
    .limit(limit);
  if (error) {
    // Graceful degradation: an empty related section is better than a 500.
    console.error("[public-jobs] getRelatedJobs failed:", error.message);
    return [];
  }
  return (data as unknown as PublicJobRow[]).map((row) => toPublicJob(row));
}

/**
 * The jobs listed on a category page (`/categories/[slug]`), filtered by the
 * database instead of in JavaScript.
 *
 * The category rule is `effectiveCategorySlugs(job).includes(slug)` — see
 * `effectiveCategorySlugs()`. Expressed in PostgREST that is:
 *
 *   category_slugs @> {slug}                      -- the modern multi-category case
 *   OR (category_slugs = {} AND category_id = X) -- the legacy single-category case
 *
 * Both branches are needed: the second one only matches rows written before
 * migration 026, and dropping it would silently hide them from the page.
 *
 * `overlaps` alone is NOT equivalent — it cannot express the legacy branch.
 * A single `or` mixing a top-level column with an embedded one does not
 * parse in PostgREST, so the legacy branch uses `category_id` (top-level)
 * instead of the embedded `job_categories.slug`. `category_id` is the same
 * relation the embedded slug resolves through, so the two are equivalent.
 */
export async function getPublishedJobsByCategory(category: PublicCategory): Promise<Job[]> {
  const supabase = await publicClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(jobCardSelect)
    .eq("status", "PUBLISHED")
    .or(
      `category_slugs.cs.{${category.slug}},and(category_slugs.eq.{},category_id.eq.${category.id})`,
    )
    .order("publication_start", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`PUBLIC_CATEGORY_JOBS_FAILED: ${error.message}`);
  return (data as unknown as PublicJobRow[]).map((row) => toPublicJob(row));
}

/**
 * The jobs listed on a location page (`/locations/[slug]`), filtered by the
 * database instead of in JavaScript.
 *
 * The location rule is "the job's regency is this location, OR the job's area
 * belongs to this location" — see `location-view.tsx`. In the database that is
 *
 *   location_id = <location row>   -- the job's own regency
 *   OR area IN (<the location's areas>)
 *
 * Both branches are needed: a job is listed under a location either through
 * its regency or through the area it sits in (a job in "Ubud" is listed on the
 * Gianyar page even when its regency row says something else).
 *
 * Area values are quoted because several contain a space ("Nusa Lembongan"),
 * and escaped so a value can never break out of the filter expression.
 */
export async function getPublishedJobsByLocation(location: PublicLocation): Promise<Job[]> {
  const supabase = await publicClient();
  const areas: string[] = location.areas ?? [];
  const areaList = areas.length
    ? `area.in.(${areas.map((area) => `"${area.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`).join(",")})`
    : "";

  const { data, error } = await supabase
    .from("jobs")
    .select(jobCardSelect)
    .eq("status", "PUBLISHED")
    .or([`location_id.eq.${location.id}`, areaList].filter(Boolean).join(","))
    .order("publication_start", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`PUBLIC_LOCATION_JOBS_FAILED: ${error.message}`);
  return (data as unknown as PublicJobRow[]).map((row) => toPublicJob(row));
}

/**
 * The number of published jobs per category slug.
 *
 * `/categories` renders a count next to every category tile, and used to
 * download all ~200 published jobs (each with five JOINs) to count them in
 * JavaScript. A single narrow column read (`category_slugs`) is enough, and
 * the counts are then grouped in memory.
 *
 * The legacy fallback (rows with an empty `category_slugs` array) is applied
 * with the same rule as `effectiveCategorySlugs()`.
 */
export async function getPublishedCategoryCounts(): Promise<Record<string, number>> {
  const supabase = await publicClient();
  const { data, error } = await supabase
    .from("jobs")
    .select("category_slugs, job_categories(slug)")
    .eq("status", "PUBLISHED");
  if (error) throw new Error(`PUBLIC_CATEGORY_COUNTS_FAILED: ${error.message}`);

  const counts: Record<string, number> = {};
  for (const row of (data ?? []) as unknown as Pick<
    PublicJobRow,
    "category_slugs" | "job_categories"
  >[]) {
    for (const slug of effectiveCategorySlugs(row)) {
      counts[slug] = (counts[slug] ?? 0) + 1;
    }
  }
  return counts;
}

/**
 * The published job index — the three fields the sitemap needs.
 *
 * `app/sitemap.ts` used to call `getPublishedJobs()`, which downloads every
 * published job with five JOINs each (description, requirements, benefits, …)
 * only to read `slug`, `publishedAt` and the category membership. The sitemap
 * runs on every crawl and on every revalidation, so it was one of the
 * heaviest payloads on the site.
 *
 * The narrow projection is ~5x smaller, and it also lifts the 400-row cap of
 * the list query: a sitemap must list EVERY published job, otherwise older
 * postings silently disappear from search results.
 */
export async function getPublishedJobIndex(): Promise<
  { slug: string; publishedAt: string | null; categorySlugs: string[] }[]
> {
  const supabase = await publicClient();
  const { data, error } = await supabase
    .from("jobs")
    .select("slug, publication_start, created_at, category_slugs, job_categories(slug)")
    .eq("status", "PUBLISHED");
  if (error) throw new Error(`PUBLIC_JOB_INDEX_FAILED: ${error.message}`);

  return ((data ?? []) as unknown as {
    slug: string;
    publication_start: string | null;
    created_at: string;
    category_slugs: string[] | null;
    job_categories: Relation<{ slug?: string }>;
  }[]).map((row) => ({
    slug: row.slug,
    publishedAt: row.publication_start ?? row.created_at,
    categorySlugs: effectiveCategorySlugs(row),
  }));
}

/**
 * A public category row, including its database id.
 *
 * The id is needed by `getPublishedJobsByCategory()`: the legacy branch of the
 * category rule ("empty `category_slugs`, so the primary category decides")
 * filters on the top-level `category_id` column, because a PostgREST logic
 * tree cannot mix a top-level column with an embedded one.
 */
export type PublicCategory = Category & { id: string };

/** A public location row, including its database id (see `PublicCategory`). */
export type PublicLocation = Location & { id: string };

/**
 * One category row, memoised for the lifetime of a single request.
 *
 * `/categories/[slug]` reads the category twice per request (in
 * `generateMetadata()` and in the page body); this collapses that into one
 * query. The row is read by slug rather than from the full taxonomy, because
 * the page only ever needs this one category.
 */
export const getPublicCategoryBySlug = cache(async (slug: string): Promise<PublicCategory | null> => {
  const supabase = await publicClient();
  const { data, error } = await supabase
    .from("job_categories")
    .select("id, slug, name, name_en, icon")
    .eq("slug", slug)
    .maybeSingle();
  if (error || !data) return null;
  return data as PublicCategory;
});

/** One location row, memoised per request (same reason as the category above). */
export const getPublicLocationBySlug = cache(async (slug: string): Promise<PublicLocation | null> => {
  const supabase = await publicClient();
  const { data, error } = await supabase
    .from("job_locations")
    .select("id, slug, name, areas")
    .eq("slug", slug)
    .maybeSingle();
  if (error || !data) return null;
  return data as PublicLocation;
});

/**
 * Reference data for the public filter UI: categories, locations and job
 * types.
 *
 * These three tables are small and change rarely (an admin adds a category
 * every few weeks) but were re-read from the database on EVERY public page
 * render — measured at 158 ms / 154 ms / 140 ms per request, i.e. three
 * sequential round trips before a single job row was fetched. They are the
 * same data for every visitor, so they are cached.
 *
 * The cached reads use the COOKIE-FREE public client (`createPublicReadClient`),
 * not `publicClient()`: `cookies()` is a dynamic API and calling it inside an
 * `unstable_cache` scope crashes the render (see 94e48d8). The public read
 * policy on these tables is identical for anonymous and signed-in visitors,
 * so the cached rows are exactly the rows the uncached query returned.
 *
 * `revalidate` mirrors the other cached reference data in
 * `lib/repositories/public-content.ts`. The taxonomy is edited from the admin
 * dashboard, and `revalidatePath` calls there invalidate the route cache but
 * not this data-cache entry, so a short TTL keeps the two in step.
 */
const getCachedPublicCategories = unstable_cache(
  async (): Promise<Category[]> => {
    const supabase = createPublicReadClient();
    const { data, error } = await supabase.from("job_categories").select("slug, name, name_en, icon").order("sort_order");
    if (error) throw new Error(`PUBLIC_CATEGORIES_FAILED: ${error.message}`);
    return (data ?? []) as Category[];
  },
  ["public-categories-v1"],
  { revalidate: 300 }
);

const getCachedPublicLocations = unstable_cache(
  async (): Promise<Location[]> => {
    const supabase = createPublicReadClient();
    const { data, error } = await supabase.from("job_locations").select("slug, name, areas").order("sort_order");
    if (error) throw new Error(`PUBLIC_LOCATIONS_FAILED: ${error.message}`);
    return (data ?? []) as Location[];
  },
  ["public-locations-v1"],
  { revalidate: 300 }
);

const getCachedPublicJobTypes = unstable_cache(
  async (): Promise<string[]> => {
    const supabase = createPublicReadClient();
    const { data, error } = await supabase.from("job_types").select("name").order("sort_order");
    if (error) throw new Error(`PUBLIC_JOB_TYPES_FAILED: ${error.message}`);
    return (data ?? []).map((item) => item.name);
  },
  ["public-job-types-v1"],
  { revalidate: 300 }
);

export async function getPublicCategories(): Promise<Category[]> {
  return getCachedPublicCategories();
}

export async function getPublicLocations(): Promise<Location[]> {
  return getCachedPublicLocations();
}

export async function getPublicJobTypes(): Promise<string[]> {
  return getCachedPublicJobTypes();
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
export const getCompanyPublicPage = cache(async (slug: string) => {
  const supabase = await publicClient();
  const company = await resolveCompanyBySlug(slug);
  if (!company) return null;

  const { data: jobRows, error: jobsError } = await supabase
    .from("jobs")
    .select(jobCardSelect)
    .eq("status", "PUBLISHED")
    .eq("company_id", company.id)
    .order("publication_start", { ascending: false });
  if (jobsError) throw new Error(`COMPANY_JOBS_FAILED: ${jobsError.message}`);

  return {
    company,
    canonicalSlug: companySlug(company.name),
    jobs: (jobRows as unknown as PublicJobRow[]).map((row) => toPublicJob(row)),
  };
});
