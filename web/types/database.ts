/**
 * Database types generated from web/supabase/schema.sql (spec §47).
 * Hand-maintained until `supabase gen types` is wired into CI; keep in sync
 * with the SQL schema.
 */

export type AdminRole = "SUPER_ADMIN" | "ADMIN" | "MODERATOR" | "FINANCE";

export type JobStatus =
  | "DRAFT"
  | "PENDING_PAYMENT"
  | "PENDING_REVIEW"
  | "PUBLISHED"
  | "REJECTED"
  | "EXPIRED"
  | "REMOVED";

export type PaymentStatus =
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "EXPIRED"
  | "CANCELLED"
  | "REFUND_REQUESTED"
  | "REFUNDED";

export type RefundStatus = "REQUESTED" | "PROCESSING" | "COMPLETED" | "FAILED";
export type ReportStatus = "OPEN" | "REVIEWING" | "RESOLVED" | "DISMISSED";
export type BannerStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "EXPIRED";
export type WorkMode = "onsite" | "hybrid" | "remote";
export type ApplyMethod = "whatsapp" | "email" | "url";

export type AuditAction =
  | "LOGIN"
  | "LOGOUT"
  | "APPROVE"
  | "REJECT"
  | "REQUEST_CHANGES"
  | "EDIT_JOB"
  | "CREATE_JOB"
  | "DELETE_JOB"
  | "HIDE_JOB"
  | "CREATE_EVENT"
  | "EDIT_EVENT"
  | "DELETE_EVENT"
  | "REFUND"
  | "MANUAL_REFUND"
  | "CHANGE_PRICING"
  | "CHANGE_SETTINGS"
  | "CHANGE_CMS"
  | "CREATE_TESTIMONIAL"
  | "EDIT_TESTIMONIAL"
  | "DELETE_TESTIMONIAL"
  | "CREATE_ARTICLE"
  | "EDIT_ARTICLE"
  | "DELETE_ARTICLE"
  | "CREATE_ADMIN"
  | "REMOVE_ADMIN";

export interface Admin {
  id: string;
  email: string;
  full_name: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface JobCategory {
  id: string;
  slug: string;
  name: string;
  name_en: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface JobLocation {
  id: string;
  slug: string;
  name: string;
  name_en: string;
  areas: string[];
  sort_order: number;
  is_active: boolean;
  created_at: string;
}



export interface JobType {
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
}

export interface JobPackage {
  id: string;
  code: "BASIC" | "FEATURED" | "PREMIUM" | string;
  price_idr: number;
  duration_days: number;
  featured_days: number;
  tier: "normal" | "featured" | "premium" | string;
  tagline: string;
  features: string[];
  is_active: boolean;
  sort_order: number;
  /** Optional discounted price (must be < price_idr) — migration 013. */
  promo_price_idr: number | null;
  /** Optional discount percentage 1-99 — migration 013. */
  promo_percent: number | null;
  created_at: string;
  updated_at: string;
}

export interface Company {
  id: string;
  name: string;
  name_normalized: string;
  description: string;
  logo_url: string | null;
  website: string | null;
  instagram: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  is_blacklisted: boolean;
  created_at: string;
  updated_at: string;
}

export interface Job {
  id: string;
  slug: string;
  status: JobStatus;
  title: string;
  category_id: string;
  type_id: string;
  type_ids: string[];
  type_names?: string[];
  description: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  skills: string[];
  languages: string[];
  salary_min: number | null;
  salary_max: number | null;
  salary_visible: boolean;
  experience: string | null;
  education: string | null;
  positions: number;
  work_mode: WorkMode;
  deadline: string | null;
  location_id: string;
  location_ids: string[];
  location_names?: string[];
  location_branches?: JobBranch[];
  area: string;
  apply_whatsapp: string | null;
  apply_email: string | null;
  apply_url: string | null;
  company_id: string | null;
  company_name: string;
  company_logo_url: string | null;
  /** Optional employer-uploaded poster image (migration 022). */
  poster_url: string | null;
  /** Additional role titles for the same posting, primary `title` excluded (migration 025). */
  extra_titles: string[];
  package_id: string | null;
  submission_id: string | null;
  publication_start: string | null;
  publication_end: string | null;
  featured_start: string | null;
  featured_end: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  management_token: string;
  view_count: number;
  created_at: string;
  updated_at: string;
}

export interface JobSubmission {
  id: string;
  job_id: string;
  package_id: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  agree_terms: boolean;
  created_at: string;
}

/** What a payment was collected for (migration 018 — one money table, §5–6/§77). */
export type PaymentPurpose = "job_post" | "cv_export";

export interface Payment {
  id: string;
  /** Set for job-post payments; NULL for CV purchases (exactly one target). */
  submission_id: string | null;
  purpose: PaymentPurpose;
  /** Set for CV purchases; NULL for job-post payments (exactly one target). */
  cv_document_id: string | null;
  provider: string;
  external_id: string;
  provider_ref: string | null;
  transaction_id: string | null;
  amount_idr: number;
  status: PaymentStatus;
  payment_type: string | null;
  raw_payload: Record<string, unknown> | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Refund {
  id: string;
  payment_id: string;
  provider: string;
  external_id: string;
  amount_idr: number;
  reason: string;
  status: RefundStatus;
  raw_payload: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface JobReport {
  id: string;
  job_id: string;
  reason: string;
  details: string | null;
  reporter_contact: string | null;
  status: ReportStatus;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface Banner {
  id: string;
  title: string;
  image_url: string;
  link_url: string | null;
  placement: string;
  status: BannerStatus;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CmsPage {
  id: string;
  slug: string;
  title_id: string;
  title_en: string;
  body_id: string;
  body_en: string;
  is_published: boolean;
  updated_by: string | null;
  updated_at: string;
}

export interface CvProduct {
  id: string;
  code: string;
  price_idr: number;
  tagline: string;
  features: string[];
  is_active: boolean;
  sort_order: number;
  /** Optional discounted price (must be < price_idr) — migration 018. */
  promo_price_idr: number | null;
  /** Optional discount percentage 1-99 — migration 018. */
  promo_percent: number | null;
  created_at: string;
  updated_at: string;
}

/** Lifecycle of a CV document (migration 018). */
export type CvDocumentStatus = "DRAFT" | "SAVED" | "PURCHASED";

/**
 * One CV, reached only through its private token URL (no job-seeker accounts).
 * `data` is the structured resume JSON described in docs/BALI_KERJA_CV_MAKER_SPEC.md.
 */
export interface CvDocument {
  id: string;
  private_token: string;
  status: CvDocumentStatus;
  data: Record<string, unknown>;
  template_code: string;
  lang: "id" | "en";
  accent_color: string;
  contact_email: string | null;
  export_count: number;
  last_export_at: string | null;
  purchased_at: string | null;
  /** Paid access window: purchased_at + 30 days (migration 021). NULL = no window. */
  access_expires_at: string | null;
  created_at: string;
  updated_at: string;
  expires_at: string;
}
export interface AuditLog {
  id: string;
  admin_id: string | null;
  action: AuditAction;
  entity: string;
  entity_id: string | null;
  previous_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  ip: string | null;
  created_at: string;
}

export type EventStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type EventPriceType = "free" | "paid";

export interface EventRow {
  id: string;
  title: string;
  slug: string;
  organizer: string;
  category: string;
  event_date: string;
  /**
   * Optional last day of a multi-day event (migration 028).
   * NULL/empty = single-day event (the only shape that existed before), so
   * every legacy row stays valid and renders exactly as it used to.
   */
  end_date: string | null;
  start_time: string;
  end_time: string;
  location: string;
  location_address: string;
  /** Optional explicit Google Maps URL (migration 024). NULL/empty = no maps button. */
  maps_url: string | null;
  poster_url: string | null;
  registration_url: string | null;
  registration_info: string;
  price_type: EventPriceType;
  price_amount: number;
  summary: string;
  content: string;
  status: EventStatus;
  featured: boolean;
  created_at: string;
  updated_at: string;
}

export type PublicEvent = EventRow;

export interface JobBranch {
  regency: string;
  area: string;
}

export type TestimonialTag = "seeker" | "employer" | "general";

export interface TestimonialRow {
  id: string;
  name: string;
  role_id: string;
  role_en: string;
  company: string | null;
  avatar_url: string | null;
  rating: number;
  tag: TestimonialTag;
  content_id: string;
  content_en: string;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface PublicTestimonial {
  id: string;
  name: string;
  roleId: string;
  roleEn: string;
  company: string | null;
  avatarUrl: string | null;
  rating: number;
  tag: TestimonialTag;
  contentId: string;
  contentEn: string;
  displayOrder: number;
}

export type ArticleStatus = "draft" | "published";

export interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content_html: string;
  content_json: Record<string, unknown> | null;
  cover_image_url: string | null;
  cover_image_alt: string | null;
  category: string;
  author_name: string;
  reading_time_minutes: number;
  status: ArticleStatus;
  seo_title: string | null;
  seo_description: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export type ArticleSummary = Omit<Article, "content_html" | "content_json">;



