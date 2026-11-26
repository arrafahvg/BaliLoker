export type Tier = "web_only" | "normal" | "featured" | "premium";
export type WorkMode = "onsite" | "remote" | "hybrid";
export type Lang = "id" | "en";

export interface Location {
  slug: string;
  name: string;
  areas: string[];
}

export interface JobBranch {
  regency: string;
  area: string;
}

export interface Category {
  slug: string;
  /** Indonesian label (job_categories.name). */
  name: string;
  /**
   * English label (job_categories.name_en). Populated by migration 029 — before
   * that every row was an empty string, so English visitors saw Indonesian
   * names. Optional so partial/seed objects stay valid: read it through
   * categoryLabel() instead of touching it directly.
   */
  name_en?: string;
  icon: string;
}

export interface Package {
  id: string;
  key: string;
  price: number;
  durationDays: number;
  featuredDays: number;
  tier: Tier;
  tagline: string;
  features: string[];
  /** Optional discounted price (migration 013) — null when no promo. */
  promoPrice: number | null;
  /** Optional discount percentage 1-99 (migration 013) — null when no promo. */
  promoPercent: number | null;
}

export interface ApplyMethods {
  whatsapp: string;
  email: string;
  url: string;
  /** Applicants can apply directly on the site with a CV upload. */
  web: boolean;
}

export interface Job {
  id: string;
  slug: string;
  title: string;
  /**
   * Every title/role advertised by this posting, primary first (migration 025).
   * All of them are equal: cards render them together and search matches each.
   * Optional so partial/seed objects stay valid — read it via `jobTitles()`.
   */
  titles?: string[];
  company: string;
  logo: string;
  categorySlug: string;
  /** All category slugs; legacy/seed objects may only provide categorySlug. */
  categorySlugs?: string[];
  category: string;
  type: string;
  /** All selected job type ids (max 4). Optional for seed/partial data. */
  typeIds?: string[];
  regency: string;
  /** All selected branch location ids (max 5). Optional for seed/partial data. */
  locationIds?: string[];
  /** All job type names for the selected types. */
  typeNames?: string[];
  /** All branch location names for the selected locations. */
  locationNames?: string[];
  /** Detailed branches with area/sub-district per location (max 5). */
  branches?: JobBranch[];
  /** Total selected branches, including multiple areas in the same regency. */
  locationCount?: number;
  area: string;
  salaryMin: number;
  salaryMax: number;
  salaryVisible: boolean;
  experience: string;
  education: string;
  positions: number;
  workMode: WorkMode;
  tier: Tier;
  /** ISO timestamps for the actual publish time — used for human "x ago" labels. */
  publishedAt?: string;
  publishedDaysAgo: number;
  deadline: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  skills: string[];
  languages: string[];
  applyMethods: ApplyMethods;
  companyDesc: string;
  website: string;
  instagram: string;
  /** Optional employer-uploaded poster image; opens in a lightbox on the job page. */
  posterUrl?: string;
}