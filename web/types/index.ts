export type Tier = "normal" | "featured" | "premium";
export type WorkMode = "onsite" | "remote" | "hybrid";
export type Lang = "id" | "en";

export interface Location {
  slug: string;
  name: string;
  areas: string[];
}

export interface Category {
  slug: string;
  name: string;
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
  company: string;
  logo: string;
  categorySlug: string;
  category: string;
  type: string;
  regency: string;
  area: string;
  salaryMin: number;
  salaryMax: number;
  salaryVisible: boolean;
  experience: string;
  education: string;
  positions: number;
  workMode: WorkMode;
  tier: Tier;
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
}