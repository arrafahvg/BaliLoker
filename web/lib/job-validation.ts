import "server-only";
import { getCategoriesBySlugs, getJobTypeByName, getLocationBySlug } from "@/lib/repositories/posting";
import { sanitizeRichText, validateRichText } from "@/lib/rich-text";
import { parseExtraTitles, TITLE_MAX, TITLE_MIN } from "@/lib/job-titles";
import type { JobCategory, JobLocation, JobType } from "@/types/database";

export interface JobInput {
  title: string; companyName: string; description: string; categorySlug: string; categorySlugs: string[]; type: string;
  locationSlug: string; area: string; packageCode?: string; salaryMin: number | null; salaryMax: number | null;
  salaryVisible: boolean; experience: string | null; education: string | null; positions: number;
  workMode: string; deadline: string | null; applyWhatsapp: string | null; applyEmail: string | null;
  applyUrl: string | null; responsibilities: string[]; requirements: string[]; benefits: string[];
  skills: string[]; languages: string[];
  /** Additional role titles for the SAME posting (migration 025) — primary `title` excluded. */
  extraTitles: string[];
  /** Optional employer-uploaded images — our own Storage buckets only. */
  companyLogoUrl: string | null;
  posterUrl: string | null;
}
export interface ValidationError { field: string; code: string; }

/**
 * Storage URL guard: an uploaded image must be an `https` URL inside OUR OWN
 * bucket, so a public job page can never be pointed at third-party content.
 * Shared by the public submission route and the admin/draft boundary.
 */
export function isOwnBucketUrl(url: string, bucket: "logos" | "posters" | "banners"): boolean {
  return /^https:\/\//.test(url) && url.includes(`/storage/v1/object/public/${bucket}/`);
}


function arr(body: Record<string, unknown>, k: string): string[] {
  const v = body[k];
  if (!Array.isArray(v)) return [];
  return v.map((x) => String(x).trim()).filter(Boolean).slice(0, 20);
}

export function parseJobBody(body: Record<string, unknown>): { data?: JobInput; errors?: ValidationError[] } {
  const str = (k: string) => String(body[k] ?? "").trim();
  const title = str("title");
  const companyName = str("company");
  const description = str("description");
  const categorySlug = str("categorySlug");
  const categorySlugs = arr(body, "categorySlugs");
  const normalizedCategorySlugs = categorySlugs.length > 0 ? categorySlugs : [categorySlug];
  const type = str("type");
  const locationSlug = str("regency");
  const area = str("area");
  const packageCode = str("packageCode");
  const errors: ValidationError[] = [];
  if (!categorySlug || normalizedCategorySlugs.some((slug) => !slug)) errors.push({ field: "category", code: "CATEGORY_INVALID" });
  if (normalizedCategorySlugs.length > 5) errors.push({ field: "category", code: "CATEGORY_INVALID" });
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) errors.push({ field: "title", code: "TITLE_LENGTH" });
  // Optional additional roles for the SAME posting (migration 025). Over-long or
  // over-count lists are rejected — never silently truncated — so the poster
  // stays in control of what is advertised.
  const extra = parseExtraTitles(body.extraTitles, title);
  if (extra.invalid) errors.push({ field: "extraTitles", code: "TITLE_LENGTH" });
  const companyLogoUrl = str("companyLogoUrl");
  const posterUrl = str("posterUrl");
  if (companyLogoUrl && !isOwnBucketUrl(companyLogoUrl, "logos")) errors.push({ field: "companyLogoUrl", code: "LOGO_URL_INVALID" });
  if (posterUrl && !isOwnBucketUrl(posterUrl, "posters")) errors.push({ field: "posterUrl", code: "POSTER_URL_INVALID" });
  if (!companyName || companyName.length > 120) errors.push({ field: "company", code: "COMPANY_REQUIRED" });
  // Employers edit descriptions as rich HTML; validate the *visible* text.
  const richDesc = validateRichText(sanitizeRichText(description), 30, 50000);
  if (!richDesc.ok) errors.push({ field: "description", code: richDesc.code === "RICH_TEXT_TOO_SHORT" ? "DESCRIPTION_TOO_SHORT" : "DESCRIPTION_TOO_LONG" });
  const salaryMin = body.salaryMin ? Number(body.salaryMin) : null;
  const salaryMax = body.salaryMax ? Number(body.salaryMax) : null;
  if (salaryMin !== null && (!Number.isFinite(salaryMin) || salaryMin < 0)) errors.push({ field: "salaryMin", code: "SALARY_INVALID" });
  if (salaryMax !== null && (!Number.isFinite(salaryMax) || salaryMax < 0)) errors.push({ field: "salaryMax", code: "SALARY_INVALID" });
  if (salaryMin !== null && salaryMax !== null && salaryMax < salaryMin) errors.push({ field: "salary", code: "SALARY_RANGE" });
  const whatsapp = str("applyWhatsapp").replace(/[^0-9+]/g, "");
  const applyEmail = str("applyEmail");
  const applyUrl = str("applyUrl");
  const hasApply = Boolean(whatsapp) || Boolean(applyEmail) || Boolean(applyUrl);
  if (!hasApply) errors.push({ field: "apply", code: "APPLY_METHOD_REQUIRED" });
  if (applyUrl && !/^https?:\/\//.test(applyUrl)) errors.push({ field: "applyUrl", code: "APPLY_URL_INVALID" });
  if (errors.length) return { errors };
  return {
    data: {
      title, companyName, description: richDesc.ok ? richDesc.html : "", categorySlug, categorySlugs: normalizedCategorySlugs, type, locationSlug, area,
      packageCode: packageCode || undefined,
      salaryMin, salaryMax, salaryVisible: body.salaryVisible !== false,
      experience: str("experience") || null, education: str("education") || null,
      positions: Math.min(Math.max(Number(body.positions) || 1, 1), 99),
      workMode: ["onsite", "hybrid", "remote"].includes(str("workMode")) ? str("workMode") : "onsite",
      deadline: str("deadline") || null, applyWhatsapp: whatsapp || null, applyEmail: applyEmail || null,
      applyUrl: applyUrl || null, responsibilities: arr(body, "responsibilities"), requirements: arr(body, "requirements"),
      benefits: arr(body, "benefits"), skills: arr(body, "skills"), languages: arr(body, "languages"),
      extraTitles: extra.titles,
      companyLogoUrl: companyLogoUrl || null,
      posterUrl: posterUrl || null,
    },
  };
}

export interface ResolvedTaxonomies {
  category: JobCategory;
  categories: JobCategory[];
  jobType: JobType;
  location: JobLocation;
}

export async function resolveTaxonomies(input: JobInput) {
  const categorySlugs = [...new Set(input.categorySlugs?.length ? input.categorySlugs : [input.categorySlug])];
  const [categories, jobType, location] = await Promise.all([
    getCategoriesBySlugs(categorySlugs), getJobTypeByName(input.type), getLocationBySlug(input.locationSlug),
  ]);
  const category = categories.find((item) => item.slug === categorySlugs[0]);
  if (!category || categories.length !== categorySlugs.length) return { error: { field: "category", code: "CATEGORY_INVALID" } };
  if (!jobType) return { error: { field: "type", code: "TYPE_INVALID" } };
  if (!location) return { error: { field: "location", code: "LOCATION_INVALID" } };
  if (input.area && !location.areas.includes(input.area)) return { error: { field: "area", code: "AREA_INVALID" } };
  return { resolved: { category, categories, jobType, location } };
}

