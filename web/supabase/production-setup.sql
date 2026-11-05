-- ==============================================================================
-- BaliKerja - PRODUCTION database one-shot setup
-- ------------------------------------------------------------------------------
-- Created 2026-09-09. Paste this ENTIRE file into the target (fresh) project's
-- Supabase SQL Editor and run it once, in order. It is the concatenation of:
--   web/supabase/schema.sql                       (base schema + everything + seed)
--   web/supabase/migrations/002_package_copy.sql
--   web/supabase/migrations/003_automation.sql    (self-guarding; safe without pg_cron)
--   web/supabase/migrations/004_moderation_requests.sql
--   web/supabase/migrations/005_risk_flags.sql
--   web/supabase/migrations/007_midtrans_transaction_refs.sql
--   web/supabase/migrations/008_closed_jobs.sql
--   web/supabase/migrations/009_companies_public_read.sql
--   web/supabase/migrations/010_announcement_banners.sql
--   web/supabase/migrations/011_web_apply_cv.sql
--   web/supabase/migrations/012_apply_contact_optional.sql
--   web/supabase/migrations/013_package_promo.sql
--   web/supabase/migrations/014_settings_rls.sql
--   web/supabase/migrations/015_legal_pages_seed.sql
--   web/supabase/migrations/016_announcement_colors.sql
--   web/supabase/migrations/017_banners_public_read.sql
--   web/supabase/migrations/022_job_posters.sql   (job poster image + `posters` bucket)
--   web/supabase/migrations/023_events.sql        (community events hub + public read RLS)
--   web/supabase/migrations/024_event_maps_url.sql (optional Google Maps link per event)
--   web/supabase/migrations/025_job_extra_titles.sql (multi-role titles + rebuilt search vector)
--   web/supabase/migrations/026_job_multiple_categories.sql (multiple categories per job)
--   web/supabase/migrations/027_location_areas_enrichment.sql (enriched regency sub-area lists)
--   web/supabase/migrations/028_event_end_date.sql  (optional multi-day event end date)
--   web/supabase/migrations/029_categories_enrichment.sql (bilingual names, 12 new Bali categories, drop internship + remote)
--   web/supabase/migrations/030_package_duration_90.sql   (packages run 90 days + grandfather live jobs)
--   web/supabase/migrations/031_faq_duration_copy.sql     (fix stale 30-day FAQ copy)
--   web/supabase/migrations/032_faq_duration_copy_en.sql  (English FAQ sentence 031 missed)
--   web/supabase/migrations/033_next_cache_supabase.sql  (Next.js ISR cache moved off Workers KV)
--   web/supabase/migrations/034_job_skills_search.sql    (folds jobs.skills into search_vector via IMMUTABLE wrapper)
--   web/supabase/migrations/035_search_jobs_rpc.sql      (one search RPC: filter, rank, paginate in SQL)
--   web/supabase/migrations/036_job_extra_titles_10.sql   (raise extra-titles cap from 5 to 10)
--   web/supabase/migrations/037_job_multi_type_location.sql (multiple job types + multiple locations per posting)
--   web/supabase/migrations/038_search_jobs_multi_filter.sql (fix multi-type + multi-location filtering in search RPC)
--   web/supabase/migrations/039_search_jobs_area_branches.sql (filter by areas on any selected branch)
--   web/supabase/migrations/040_search_jobs_branch_count.sql (return exact branch count for job cards)
--
-- After running, still do the NON-SQL steps:
--   1) Authentication > Users > Add user (your admin email/password) to create the
--      auth.users row, then grab its UUID.
--   2) Run web/supabase/seed_admin.sql with that UUID to create the app admin row.
--   3) Set the Production env vars in Vercel (see docs/BUILD_TRACKER.md runbook).
--
-- Idempotent: safe to re-run. Keep this in sync when migrations change.
-- ==============================================================================

/* =============================== schema.sql =============================== */
-- ===========================================================================
-- BaliKerja â€” Supabase schema (docs/BALI_KERJA_BUILD_SPEC.md Â§47)
-- Run in Supabase SQL Editor (or `supabase db push`). Idempotent-ish: uses
-- CREATE IF NOT EXISTS semantics where supported.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Enums (idempotent: skip if already defined)
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.admin_role as enum ('SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'FINANCE');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.job_status as enum (
    'DRAFT',            -- created, form not completed
    'PENDING_PAYMENT',  -- form complete, awaiting payment
    'PENDING_REVIEW',   -- paid, awaiting admin moderation
    'PUBLISHED',        -- live
    'REJECTED',         -- rejected by admin (payment auto-refunded)
    'CHANGES_REQUESTED', -- admin returned for edits (Â§29)
    'EXPIRED',          -- publication_end reached (Â§48)
    'REMOVED'           -- hidden/deleted by admin (kept for records)
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum (
    'PENDING', 'PAID', 'FAILED', 'EXPIRED', 'CANCELLED',
    'REFUND_REQUESTED', 'REFUNDED'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.refund_status as enum (
    'REQUESTED', 'PROCESSING', 'COMPLETED', 'FAILED'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.report_status as enum ('OPEN', 'REVIEWING', 'RESOLVED', 'DISMISSED');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.banner_status as enum ('DRAFT', 'ACTIVE', 'PAUSED', 'EXPIRED');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.risk_severity as enum ('LOW', 'MEDIUM', 'HIGH');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Admins (Â§45). Supabase Auth (auth.users) owns credentials + sessions;
-- `admins` maps an auth user to an internal role. Login is denied unless a
-- row exists here (enforced in app + RLS below).
-- ---------------------------------------------------------------------------
create table if not exists public.admins (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null unique,
  full_name   text not null default '',
  role        public.admin_role not null default 'MODERATOR',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Sessions of record for audit purposes (Supabase Auth manages the live session)
create table if not exists public.admin_sessions (
  id          uuid primary key default gen_random_uuid(),
  admin_id    uuid not null references public.admins(id) on delete cascade,
  session_token text not null,
  ip          inet,
  user_agent  text,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index if not exists idx_admin_sessions_admin on public.admin_sessions(admin_id);

-- ---------------------------------------------------------------------------
-- Companies (Â§31, Â§56 duplicate detection by normalized name+phone)
-- ---------------------------------------------------------------------------
create table if not exists public.companies (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  name_normalized text not null,             -- lower(trim(name)) for dup detection (Â§56)
  description   text not null default '',
  logo_url      text,
  website       text,
  instagram     text,
  contact_email text,
  contact_phone text,
  is_blacklisted boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index if not exists idx_companies_dup
  on public.companies(name_normalized, coalesce(contact_phone, ''));

-- ---------------------------------------------------------------------------
-- Taxonomy: categories, locations (regencies + areas), job types (Â§19â€“20)
-- ---------------------------------------------------------------------------
create table if not exists public.job_categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  name_en     text not null default '',
  icon        text not null default 'Briefcase',
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.job_locations (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,                  -- regency
  name_en     text not null default '',
  areas       text[] not null default '{}',   -- sub-areas within regency
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.job_types (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,           -- Full-time, Part-time, ...
  sort_order  integer not null default 0,
  is_active   boolean not null default true
);

-- ---------------------------------------------------------------------------
-- Packages (Â§3). Prices/durations CMS-configurable via this table (Â§54).
-- ---------------------------------------------------------------------------
create table if not exists public.job_packages (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,         -- BASIC | FEATURED | PREMIUM
  price_idr       integer not null check (price_idr >= 0),
  duration_days   integer not null check (duration_days > 0),
  featured_days   integer not null default 0,
  tier            text not null default 'normal',  -- normal | featured | premium
  tagline         text not null default '',
  features        text[] not null default '{}',
  is_active       boolean not null default true,
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- Promo pricing (migration 013): fill ONE of these to show a discount on
  -- package cards. promo_price_idr wins when both are set; NULL = no promo.
  promo_price_idr integer check (promo_price_idr is null or (promo_price_idr >= 0 and promo_price_idr < price_idr)),
  promo_percent   integer check (promo_percent   is null or (promo_percent   > 0 and promo_percent   < 100))
);


-- ---------------------------------------------------------------------------
-- Jobs (Â§10â€“14, Â§23, Â§39, Â§47, Â§48)
-- ---------------------------------------------------------------------------
-- ============================================================================
-- Search helper (migration 034) â€” folds a text[] into a text for the
-- generated search vector.
--
-- `array_to_string` is catalogued STABLE and a generated column only accepts
-- IMMUTABLE expressions (42P17), so it is wrapped in an IMMUTABLE function.
-- The wrapper is safe: it is a pure function of its argument, and the argument
-- is a column of the very row the generated column belongs to.
-- ============================================================================
create or replace function public.immutable_text_array_to_string(arr text[])
returns text
language sql
immutable
parallel safe
as $body$
  select coalesce(array_to_string(arr, ' '), '');
$body$;

create table if not exists public.jobs (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique,
  status            public.job_status not null default 'DRAFT',

  -- Job content (Â§10)
  title             text not null,
  category_id       uuid not null references public.job_categories(id),
  category_slugs    text[] not null default '{}',
  type_id           uuid not null references public.job_types(id),
  type_ids          uuid[] not null default '{}',
  description       text not null,
  responsibilities  text[] not null default '{}',
  requirements      text[] not null default '{}',
  benefits          text[] not null default '{}',
  skills            text[] not null default '{}',
  languages         text[] not null default '{}',
  salary_min        integer,
  salary_max        integer,
  salary_visible    boolean not null default true,
  experience        text,
  education         text,
  positions         integer not null default 1,
  work_mode         text not null default 'onsite' check (work_mode in ('onsite','hybrid','remote')),
  deadline          date,

  -- Location (Â§19)
  location_id       uuid not null references public.job_locations(id),
  location_ids      uuid[] not null default '{}',
  location_branches jsonb not null default '[]',
  area              text not null,

  -- Application methods (Â§11) â€” at least one required
  apply_whatsapp    text,
  apply_email       text,
  apply_url         text,
  apply_web         boolean not null default false,  -- applicants apply on-site with CV upload
  check (coalesce(apply_whatsapp,'') <> '' or coalesce(apply_email,'') <> '' or coalesce(apply_url,'') <> '' or apply_web),

  -- Company (Â§12)
  company_id        uuid references public.companies(id),
  company_name      text not null,           -- denormalized snapshot
  company_logo_url  text,

  -- Optional employer-uploaded poster image (Â§53, migration 022)
  poster_url        text,

  -- Additional role titles for the same posting (Â§10, migration 025) â€” the
  -- primary `title` stays the headline (slug/SEO); these are extra roles that
  -- are shown and searched with equal weight.
  extra_titles      text[] not null default '{}' constraint jobs_extra_titles_max check (coalesce(array_length(extra_titles, 1), 0) <= 10),

  -- Package + lifecycle (Â§3, Â§13, Â§48)
  package_id        uuid references public.job_packages(id),
  submission_id     uuid,                    -- FK added after job_submissions
  publication_start timestamptz,
  publication_end   timestamptz,
  featured_start    timestamptz,
  featured_end      timestamptz,

  -- Moderation (Â§29)
  reviewed_by       uuid references public.admins(id),
  reviewed_at       timestamptz,
  rejection_reason  text,

  -- Private management URL (Â§14)
  management_token  text not null unique default encode(gen_random_bytes(24), 'hex'),

  -- Search (Â§72) â€” title + additional role titles + description + company + skills.
  -- Extra titles are concatenated as extra_titles[1..10] because
  -- array_to_string is STABLE and a generated column only accepts IMMUTABLE
  -- functions (42P17 "generation expression is not immutable"). Slots 1..10
  -- are guaranteed by jobs_extra_titles_max = MAX_EXTRA_TITLES (job-titles.ts).
  search_vector     tsvector generated always as (
    to_tsvector(
      'simple',
      coalesce(title,'') || ' ' ||
      coalesce(extra_titles[1],'') || ' ' ||
      coalesce(extra_titles[2],'') || ' ' ||
      coalesce(extra_titles[3],'') || ' ' ||
      coalesce(extra_titles[4],'') || ' ' ||
      coalesce(extra_titles[5],'') || ' ' ||
      coalesce(extra_titles[6],'') || ' ' ||
      coalesce(extra_titles[7],'') || ' ' ||
      coalesce(extra_titles[8],'') || ' ' ||
      coalesce(extra_titles[9],'') || ' ' ||
      coalesce(extra_titles[10],'') || ' ' ||
      coalesce(description,'') || ' ' ||
      coalesce(company_name,'') || ' ' ||
      public.immutable_text_array_to_string(skills)
    )
  ) stored,

  view_count        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists idx_jobs_status        on public.jobs(status);
create index if not exists idx_jobs_pub_start     on public.jobs(publication_start);
create index if not exists idx_jobs_pub_end       on public.jobs(publication_end);
create index if not exists idx_jobs_featured_end  on public.jobs(featured_end);
create index if not exists idx_jobs_category      on public.jobs(category_id);
create index if not exists idx_jobs_type          on public.jobs(type_id);
create index if not exists idx_jobs_type_ids      on public.jobs using gin(type_ids);
create index if not exists idx_jobs_location      on public.jobs(location_id);
create index if not exists idx_jobs_location_ids  on public.jobs using gin(location_ids);
create index if not exists idx_jobs_area          on public.jobs(area);
create index if not exists idx_jobs_package       on public.jobs(package_id);
create index if not exists idx_jobs_company       on public.jobs(company_id);
create index if not exists idx_jobs_search        on public.jobs using gin(search_vector);
create index if not exists idx_jobs_mgmt_token    on public.jobs(management_token);

-- ---------------------------------------------------------------------------
-- Risk flags (Â§26 anti-scam moderation)
-- ---------------------------------------------------------------------------
create table if not exists public.risk_flags (
  id            uuid primary key default gen_random_uuid(),
  job_id        uuid not null references public.jobs(id) on delete cascade,
  flag          text not null,
  severity      public.risk_severity not null default 'MEDIUM',
  detail        text,
  auto_detected boolean not null default true,
  resolved      boolean not null default false,
  resolved_by   uuid references public.admins(id),
  resolved_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists idx_risk_flags_job on public.risk_flags(job_id);
create index if not exists idx_risk_flags_open on public.risk_flags(job_id) where resolved is false;

-- ---------------------------------------------------------------------------
-- Submissions (one employer journey: form â†’ package â†’ pay â†’ review)
-- ---------------------------------------------------------------------------
create table if not exists public.job_submissions (
  id              uuid primary key default gen_random_uuid(),
  job_id          uuid not null references public.jobs(id) on delete cascade,
  package_id      uuid not null references public.job_packages(id),
  contact_name    text not null,
  contact_email   text not null,
  contact_phone   text not null,
  agree_terms     boolean not null default false,
  created_at      timestamptz not null default now()
);
do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'fk_jobs_submission'
  ) then
    alter table public.jobs
      add constraint fk_jobs_submission
      foreign key (submission_id) references public.job_submissions(id);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Payments (Â§5â€“6, Â§77). Provider-abstracted: provider + external_id keys.
-- ---------------------------------------------------------------------------
create table if not exists public.payments (
  id              uuid primary key default gen_random_uuid(),
  submission_id   uuid not null references public.job_submissions(id) on delete cascade,
  provider        text not null default 'midtrans',   -- midtrans | xendit ...
  external_id     text not null unique,               -- provider order id (idempotency key)
  provider_ref    text,
  transaction_id  text,
  amount_idr      integer not null check (amount_idr >= 0),
  status          public.payment_status not null default 'PENDING',
  payment_type    text,                                -- qris, gopay, bank_transfer ...
  raw_payload     jsonb,
  paid_at         timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists idx_payments_status     on public.payments(status);
create index if not exists idx_payments_submission on public.payments(submission_id);

create table if not exists public.payment_webhooks (
  id              uuid primary key default gen_random_uuid(),
  provider        text not null,
  external_id     text not null,
  signature_valid boolean not null default false,
  payload         jsonb not null,
  processed_at    timestamptz,               -- null = unprocessed (idempotency Â§44)
  created_at      timestamptz not null default now()
);
create index if not exists idx_webhooks_external on public.payment_webhooks(external_id);

create table if not exists public.refunds (
  id            uuid primary key default gen_random_uuid(),
  payment_id    uuid not null references public.payments(id) on delete cascade,
  provider      text not null,
  external_id   text not null unique,          -- provider refund id (idempotency)
  amount_idr    integer not null,
  reason        text not null default 'job_rejected',
  status        public.refund_status not null default 'REQUESTED',
  raw_payload   jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_refunds_payment on public.refunds(payment_id);
create index if not exists idx_refunds_status  on public.refunds(status);

-- ---------------------------------------------------------------------------
-- Seeker-side interactions (Â§24, analytics)
-- ---------------------------------------------------------------------------
create table if not exists public.job_reports (
  id           uuid primary key default gen_random_uuid(),
  job_id       uuid not null references public.jobs(id) on delete cascade,
  reason       text not null,
  details      text,
  reporter_contact text,
  status       public.report_status not null default 'OPEN',
  resolved_by  uuid references public.admins(id),
  resolved_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists idx_reports_job    on public.job_reports(job_id);
create index if not exists idx_reports_status on public.job_reports(status);

create table if not exists public.job_views (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references public.jobs(id) on delete cascade,
  viewed_at   timestamptz not null default now(),
  referrer    text,
  device      text
);
create index if not exists idx_views_job on public.job_views(job_id, viewed_at);

create table if not exists public.job_seeker_applications (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references public.jobs(id) on delete cascade,
  full_name   text not null,
  email       text,
  phone       text default '',
  note        text not null default '',
  cv_path     text not null,
  cv_name     text not null default '',
  status      text not null default 'NEW',
  created_at  timestamptz not null default now()
);
create index if not exists idx_seeker_apps_job on public.job_seeker_applications(job_id, created_at);

-- ---------------------------------------------------------------------------
-- Banners (Â§33) + impressions
-- ---------------------------------------------------------------------------
create table if not exists public.banners (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  image_url     text not null,
  link_url      text,
  placement     text not null default 'home_top',
  status        public.banner_status not null default 'DRAFT',
  starts_at     timestamptz,
  ends_at       timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.banner_impressions (
  id          uuid primary key default gen_random_uuid(),
  banner_id   uuid not null references public.banners(id) on delete cascade,
  clicked     boolean not null default false,
  occurred_at timestamptz not null default now()
);
create index if not exists idx_banner_impr on public.banner_impressions(banner_id, occurred_at);

-- Running-text announcement marquee (admin-managed ticker at top of site).
create table if not exists public.announcement_banners (
  id          uuid primary key default gen_random_uuid(),
  text_id     text not null,
  text_en     text not null default '',
  link_url    text,
  is_active   boolean not null default true,
  speed       text not null default 'normal',
  style       text not null default 'default',
  bg_color    text,                                -- custom ticker background (#hex) â€” null = style preset
  text_color  text,                                -- custom ticker text color (#hex) â€” null = inherit
  starts_at   timestamptz,
  ends_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_announcement_active on public.announcement_banners(is_active, starts_at, ends_at);

-- ---------------------------------------------------------------------------
-- CMS + settings + translations (Â§32, Â§54, Â§61)
-- ---------------------------------------------------------------------------
create table if not exists public.cms_pages (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,             -- about, terms, privacy, refund-policy ...
  title_id    text not null,
  title_en    text not null default '',
  body_id     text not null default '',
  body_en     text not null default '',
  is_published boolean not null default false,
  updated_by  uuid references public.admins(id),
  updated_at  timestamptz not null default now()
);

create table if not exists public.cms_settings (
  key         text primary key,
  value       jsonb not null,
  updated_by  uuid references public.admins(id),
  updated_at  timestamptz not null default now()
);

create table if not exists public.translations (
  id          uuid primary key default gen_random_uuid(),
  namespace   text not null,
  key         text not null,
  value_id    text not null,
  value_en    text not null,
  unique (namespace, key)
);

create table if not exists public.system_settings (
  key         text primary key,
  value       jsonb not null,
  updated_by  uuid references public.admins(id),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Notifications + email templates (Â§36â€“37, Â§63 architecture)
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  channel     text not null default 'email' check (channel in ('email','whatsapp')),
  recipient   text not null,
  template_key text not null,
  payload     jsonb not null default '{}',
  status      text not null default 'QUEUED' check (status in ('QUEUED','SENT','FAILED')),
  error       text,
  sent_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists idx_notifications_status on public.notifications(status);

create table if not exists public.email_templates (
  key         text primary key,
  subject_id  text not null,
  subject_en  text not null,
  body_id     text not null,
  body_en     text not null,
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Audit log (Â§46)
-- ---------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id           uuid primary key default gen_random_uuid(),
  admin_id     uuid references public.admins(id),
  action       text not null,
  entity       text not null,
  entity_id    text,
  previous_value jsonb,
  new_value    jsonb,
  ip           inet,
  created_at   timestamptz not null default now()
);
create index if not exists idx_audit_admin  on public.audit_logs(admin_id, created_at);
create index if not exists idx_audit_entity on public.audit_logs(entity, entity_id);

-- ---------------------------------------------------------------------------
-- Community events hub (migration 023) â€” job fairs, walk-in interviews,
-- workshops and seminars. Curated by admin; free submissions arrive via
-- WhatsApp / email. Public pages: /events (hub) and /events/[slug] (article),
-- plus a home-page section that hides itself when no upcoming event exists.
-- Posters reuse the public `posters` Storage bucket (migration 022).
-- ---------------------------------------------------------------------------
create table if not exists public.events (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null,
  slug                text not null unique,
  organizer           text not null,
  category            text not null default 'Umum',
  event_date          date not null,
  -- Multi-day events (migration 028). NULL = single-day event (legacy rows).
  end_date            date,
  start_time          text not null default '',
  end_time            text not null default '',
  location            text not null,
  location_address    text not null default '',
  maps_url            text,
  poster_url          text,
  registration_url    text,
  registration_info   text not null default '',
  price_type          text not null default 'free',   -- 'free' | 'paid'
  price_amount        numeric not null default 0,
  summary             text not null default '',
  content             text not null default '',
  status              text not null default 'PUBLISHED', -- 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  featured            boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists idx_events_status_date on public.events(status, event_date);
-- Multi-day support (migration 028): an end date can never precede the start.
alter table public.events drop constraint if exists events_end_date_after_start;
alter table public.events
  add constraint events_end_date_after_start
  check (end_date is null or end_date >= event_date);
create index if not exists idx_events_status_end_date on public.events(status, end_date);

-- ===========================================================================
-- ROW LEVEL SECURITY (Â§44, Â§45 â€” server-side enforcement, not route hiding)
-- Public (anon) can read only what is public. Writes go through the
-- service-role key (API routes) or authenticated admins.
-- ===========================================================================
alter table public.jobs               enable row level security;
alter table public.job_categories     enable row level security;
alter table public.job_locations      enable row level security;
alter table public.job_types          enable row level security;
alter table public.job_packages       enable row level security;
alter table public.companies          enable row level security;
alter table public.cms_pages          enable row level security;
alter table public.banners            enable row level security;
alter table public.announcement_banners enable row level security;
alter table public.translations       enable row level security;
alter table public.admins             enable row level security;
alter table public.audit_logs         enable row level security;
alter table public.payments           enable row level security;
alter table public.refunds            enable row level security;
alter table public.job_submissions    enable row level security;
alter table public.job_seeker_applications enable row level security;
alter table public.risk_flags          enable row level security;
alter table public.cms_settings        enable row level security;
alter table public.system_settings     enable row level security;
alter table public.events              enable row level security;

-- Public reads
drop policy if exists "public read published jobs" on public.jobs;
create policy "public read published jobs" on public.jobs
  for select using (status = 'PUBLISHED' and publication_end > now());
drop policy if exists "public read categories" on public.job_categories;
create policy "public read categories" on public.job_categories
  for select using (is_active);
drop policy if exists "public read locations" on public.job_locations;
create policy "public read locations" on public.job_locations
  for select using (is_active);
drop policy if exists "public read job types" on public.job_types;
create policy "public read job types" on public.job_types
  for select using (is_active);
drop policy if exists "public read packages" on public.job_packages;
create policy "public read packages" on public.job_packages
  for select using (is_active);
drop policy if exists "public read cms pages" on public.cms_pages;
create policy "public read cms pages" on public.cms_pages
  for select using (is_published);
drop policy if exists "public read active banners" on public.banners;
create policy "public read active banners" on public.banners
  for select using (status = 'ACTIVE');
drop policy if exists "public read announcement banners" on public.announcement_banners;
create policy "public read announcement banners" on public.announcement_banners
  for select using (is_active);
drop policy if exists "public read published events" on public.events;
create policy "public read published events" on public.events
  for select using (status = 'PUBLISHED');
drop policy if exists "public read translations" on public.translations;
create policy "public read translations" on public.translations
  for select using (true);

drop policy if exists "public read cms_settings" on public.cms_settings;
create policy "public read cms_settings" on public.cms_settings
  for select using (true);

drop policy if exists "public read system_settings" on public.system_settings;
create policy "public read system_settings" on public.system_settings
  for select using (true);

-- Admins: read own role row; authenticated admins get broader access granted
-- by app-level checks (service role used for all admin writes).
drop policy if exists "admins read own row" on public.admins;
create policy "admins read own row" on public.admins
  for select using (auth.uid() = id);

-- Auto-detect risk signals for a job (Â§26). Returns JSON array of {flag, severity, detail}.
create or replace function public.detect_risk_flags(p_job_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
  declare
    job_rec record;
    sub_rec record;
    flags jsonb := '[]'::jsonb;
  begin
    select j.*, s.contact_email, s.contact_phone, s.contact_name
      into job_rec
      from public.jobs j
      left join public.job_submissions s on s.job_id = j.id
      where j.id = p_job_id;

    if job_rec is null then return flags; end if;

    if job_rec.salary_max is not null and job_rec.salary_max > 50000000 then
      flags := flags || jsonb_build_object('flag','HIGH_SALARY','severity','MEDIUM','detail','Gaji maksimum di atas Rp50 juta');
    end if;
    if job_rec.salary_min is not null and job_rec.salary_min > 100000000 then
      flags := flags || jsonb_build_object('flag','VERY_HIGH_SALARY','severity','HIGH','detail','Gaji minimum di atas Rp100 juta');
    end if;

    if job_rec.title is not null and length(job_rec.title) > 5 then
      if (length(regexp_replace(job_rec.title, '[^A-Z]', '', 'g'))::float / greatest(length(job_rec.title),1)::float) > 0.6 then
        flags := flags || jsonb_build_object('flag','EXCESSIVE_CAPS','severity','LOW','detail','Judul menggunakan terlalu banyak huruf kapital');
      end if;
    end if;

    if job_rec.contact_email is not null and job_rec.contact_email ~* '@(guerrillamail|tempmail|10minutemail|mailinator)\.' then
      flags := flags || jsonb_build_object('flag','SUSPICIOUS_EMAIL_DOMAIN','severity','HIGH','detail','Domain email sekali pakai terdeteksi');
    end if;

    if exists (select 1 from public.jobs j2 where j2.id <> job_rec.id and lower(j2.title) = lower(job_rec.title) and j2.status in ('PUBLISHED','PENDING_REVIEW')) then
      flags := flags || jsonb_build_object('flag','DUPLICATE_TITLE','severity','MEDIUM','detail','Judul sama sudah ada di lowongan lain');
    end if;

    if exists (select 1 from public.job_submissions s2 where s2.contact_email = job_rec.contact_email and s2.job_id <> job_rec.id) then
      flags := flags || jsonb_build_object('flag','REPEATED_POSTER','severity','LOW','detail','Email yang sama pernah mengirim lowongan lain');
    end if;

    return flags;
  end;
$$;

-- Admin (authenticated + active admin row) reads on operational tables
create or replace function public.is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.admins a
    where a.id = auth.uid() and a.is_active
  );
$$;

drop policy if exists "admin read all jobs" on public.jobs;
create policy "admin read all jobs" on public.jobs
  for select to authenticated using (public.is_admin());
drop policy if exists "admin read audit" on public.audit_logs;
create policy "admin read audit" on public.audit_logs
  for select to authenticated using (public.is_admin());
drop policy if exists "admin read payments" on public.payments;
create policy "admin read payments" on public.payments
  for select to authenticated using (public.is_admin());
drop policy if exists "admin read refunds" on public.refunds;
create policy "admin read refunds" on public.refunds
  for select to authenticated using (public.is_admin());
drop policy if exists "admin read submissions" on public.job_submissions;
create policy "admin read submissions" on public.job_submissions
  for select to authenticated using (public.is_admin());

drop policy if exists "admin read seeker applications" on public.job_seeker_applications;
create policy "admin read seeker applications" on public.job_seeker_applications
  for select to authenticated using (public.is_admin());

drop policy if exists "admin read risk_flags" on public.risk_flags;
create policy "admin read risk_flags" on public.risk_flags
  for select to authenticated using (public.is_admin());

-- ===========================================================================
-- STORAGE (Â§53): buckets + policies
-- ===========================================================================
insert into storage.buckets (id, name, public)
values ('logos', 'logos', true), ('banners', 'banners', true), ('posters', 'posters', true)
on conflict (id) do nothing;

drop policy if exists "public read logos" on storage.objects;
create policy "public read logos" on storage.objects
  for select using (bucket_id in ('logos','banners','posters'));
drop policy if exists "admin write logos" on storage.objects;
create policy "admin write logos" on storage.objects
  for insert to authenticated with check (bucket_id in ('logos','banners') and public.is_admin());


-- ===========================================================================
-- SEED DATA (Â§3 packages, Â§19 locations, Â§20 categories, Â§10 job types)
-- ===========================================================================
insert into public.job_packages (code, price_idr, duration_days, featured_days, tier, sort_order, tagline, features) values
  ('BASIC',    5000,  90, 0, 'normal',   1, 'Standard listing', array['Standard listing','Search visibility','Job detail page','90 days live']),
  ('FEATURED', 15000, 90, 7, 'featured', 2, '7 days featured', array['Featured badge','Priority placement','Homepage featured section','7 days featured, then standard']),
  ('PREMIUM',  35000, 90, 30, 'premium', 3, '30 days featured', array['Priority placement','Featured badge','Highlighted card','Homepage premium section','30 days featured'])
on conflict (code) do nothing;

insert into public.job_types (name, sort_order) values
  ('Full-time',1),('Part-time',2),('Contract',3),('Temporary',4),('Internship',5),('Freelance',6),('Daily Worker',7)
on conflict (name) do nothing;

insert into public.job_categories (slug, name, name_en, icon, sort_order) values
  ('hospitality-tourism','Perhotelan & Pariwisata','Hospitality & Tourism','Palmtree',1),
  ('hotel-villa','Hotel & Vila','Hotel & Villa','Building2',2),
  ('restaurant-fnb','Restoran & F&B','Restaurant & F&B','UtensilsCrossed',3),
  ('retail','Ritel','Retail','ShoppingBag',4),
  ('sales','Penjualan','Sales','TrendingUp',5),
  ('marketing','Pemasaran','Marketing','Megaphone',6),
  ('administration','Administrasi','Administration','FileText',7),
  ('finance-accounting','Keuangan & Akuntansi','Finance & Accounting','Calculator',8),
  ('human-resources','Sumber Daya Manusia','Human Resources','Users',9),
  ('it-technology','TI & Teknologi','IT & Technology','Laptop',10),
  ('design-creative','Desain & Kreatif','Design & Creative','Palette',11),
  ('education','Pendidikan','Education','GraduationCap',12),
  ('healthcare','Kesehatan','Healthcare','HeartPulse',13),
  ('engineering','Teknik & Rekayasa','Engineering','Wrench',14),
  ('construction','Konstruksi','Construction','HardHat',15),
  ('logistics','Logistik','Logistics','Truck',16),
  ('customer-service','Layanan Pelanggan','Customer Service','Headphones',17),
  ('security','Keamanan','Security','ShieldCheck',18),
  ('driver','Pengiriman & Supir','Driving','Car',19),
  ('freelance','Lepas Bebas','Freelance','Briefcase',20),
  ('property-maintenance','Properti & Pemeliharaan','Property & Maintenance','Home',21),
  ('housekeeping','Housekeeping','Housekeeping','Sparkles',22),
  ('spa-wellness','Spa & Wellness','Spa & Wellness','Flower2',23),
  ('accounting-tax','Akuntansi & Perpajakan','Accounting & Tax','Receipt',24),
  ('legal-compliance','Hukum & Kepatuhan','Legal & Compliance','Scale',25),
  ('procurement','Pengadaan','Procurement','ShoppingCart',26),
  ('content-social-media','Konten & Media Sosial','Content & Social Media','Camera',27),
  ('translation','Penerjemahan','Translation','Languages',28),
  ('teaching','Mengajar','Teaching','BookOpen',29),
  ('beauty-wellness','Kecantikan','Beauty','Scissors',30),
  ('fitness-yoga','Fitness & Yoga','Fitness & Yoga','Dumbbell',31),
  ('agriculture','Pertanian','Agriculture','Sprout',32)
on conflict (slug) do nothing;

insert into public.job_locations (slug, name, areas, sort_order) values
  ('badung','Badung',array['Canggu','Seminyak','Kuta','Kuta Utara','Legian','Jimbaran','Nusa Dua','Uluwatu','Kerobokan','Berawa','Pecatu','Benoa','Bukit','Umalas','Dalem','Tumbak Bayuh','Mengwi'],1),
  ('denpasar','Denpasar',array['Sanur','Renon','Kuta','Sumerta','Denpasar Barat','Denpasar Timur','Denpasar Selatan','Denpasar Utara','Pemecut','Ketewel'],2),
  ('gianyar','Gianyar',array['Ubud','Sukawati','Tegallalang','Payangan','Tampaksiring','Tenganan','Batuan','Blahbatuh','Kedewatan'],3),
  ('tabanan','Tabanan',array['Tanah Lot','Soka','Jatiluwih','Sayan','Selat','Perancak'],4),
  ('buleleng','Buleleng',array['Singaraja','Lovina','Seririt','Pemuteran','Tejakula','Sawan','Gitgit'],5),
  ('bangli','Bangli',array['Kintamani','Bedugul','Bangli','Sukawana'],6),
  ('jembrana','Jembrana',array['Negara','Medewi','Loloat','Pengambengan','Gilimanuk','Banyuwedang'],7),
  ('karangasem','Karangasem',array['Amed','Candidasa','Padangbai','Mangkun','Tulamben','Seraya'],8),
  ('klungkung','Klungkung',array['Nusa Penida','Nusa Lembongan','Nusa Ceningan','Klungkung','Kusamba','Gelgel','Tangkas'],9)
on conflict (slug) do nothing;

insert into public.system_settings (key, value) values
  ('pricing', '{"currency":"IDR","packages":["BASIC","FEATURED","PREMIUM"]}'),
  ('posting_limits', '{"max_active_per_company":50,"max_positions":99}'),
  ('site', '{"name":"BaliKerja","contact_email":"admin@balikerja.id"}'),
  ('moderation_notification_email', '"admin@bali-kerja.com"')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Â§015: Seed the three legal pages (terms / privacy / faq) with the platform
-- default content, generated from web/components/legal/legal-view.tsx via
-- scripts/gen-legal-seed.mjs (single source of truth).
-- Idempotent: existing rows (admin-edited content) are never overwritten.
-- ---------------------------------------------------------------------------
insert into public.cms_pages (slug, title_id, title_en, body_id, body_en, is_published)
values
  ('terms', 'Syarat & Ketentuan', 'Terms & Conditions',
   '[{"title":"1. Definisi","body":["\"Platform\", \"kami\", atau \"BaliKerja\" adalah situs web BaliKerja (termasuk domain dan subdomainnya) yang menghubungkan pemberi kerja dengan pencari kerja di wilayah Bali, Indonesia.","\"Pemberi Kerja\" adalah individu atau badan usaha yang memasang lowongan kerja di Platform. \"Pencari Kerja\" adalah individu yang mengakses atau melamar lowongan melalui Platform.","\"Link Kelola Lowongan\" adalah tautan privat yang diberikan kepada Pemberi Kerja untuk mengelola lowongan dan melihat data pelamar."]},{"title":"2. Penggunaan Layanan","body":["Pencari Kerja dapat mengakses dan melamar lowongan secara gratis tanpa registrasi. Layanan berbayar hanya berlaku untuk Pemberi Kerja yang memasang lowongan.","Dengan menggunakan Platform, Anda menyatakan setidaknya berusia 17 tahun dan memiliki kapasitas hukum untuk mengikatkan diri pada ketentuan ini.","Anda setuju untuk tidak menggunakan Platform untuk tujuan yang melanggar hukum, menyesatkan, atau merugikan pengguna lain."]},{"title":"3. Pemasangan Lowongan & Proses Moderasi","body":["Sebelum lowongan ditayangkan, Pemberi Kerja wajib mengisi formulir pemasangan lengkap, menyelesaikan pembayaran, dan mencentang persetujuan Syarat & Ketentuan. Lowongan yang telah dibayar masuk ke antrean moderasi admin.","BaliKerja berhak menyetujui, meminta perubahan, atau menolak lowongan apa pun demi menjaga kualitas dan keamanan Platform. Lowongan yang ditolak akan dana dikembalikan penuh (lihat bagian 6).","Pemberi Kerja bertanggung jawab penuh atas keakuratan, keabsahan, dan legalitas informasi lowongan, termasuk gaji, lokasi, persyaratan, dan metode lamaran. Lowongan harus untuk posisi yang benar-benar tersedia."]},{"title":"4. Larangan Konten Lowongan","body":["Dilarang memasang lowongan yang: fiktif atau menyesatkan; meminta pembayaran, deposit, atau pembelian produk dari pencari kerja dalam bentuk apa pun; melanggar hukum Republik Indonesia; diskriminatif berdasarkan SARA, jenis kelamin, atau status disabilitas; melibatkan pekerja di bawah umur; atau mengandung skema multi-level marketing / penghasilan cepat tanpa pekerjaan jelas.","Pelanggaran dapat berakibat penolakan lowongan tanpa refund (jika terbukti penipuan), penghapusan lowongan yang sedang tayang, dan pemblokiran dari Platform."]},{"title":"5. Link Kelola Lowongan & Data Pelamar","body":["Tautan pengelolaan bersifat rahasia dan menjadi satu-satunya akses Pemberi Kerja untuk mengelola lowongan serta melihat daftar pelamar. Tautan ini dikirim ke email yang didaftarkan saat pemasangan â€” Pemberi Kerja wajib memastikan email yang dimasukkan benar.","Pemberi Kerja bertanggung jawab menjaga kerahasiaan tautan. Siapa pun yang memiliki tautan dapat mengakses data pelamar, termasuk CV. BaliKerja tidak bertanggung jawab atas penyalahgunaan akibat kelalaian Pemberi Kerja.","Pemberi Kerja hanya boleh menggunakan data pelamar (nama, kontak, CV) untuk keperluan rekrutmen lowongan terkait, dan wajib mematuhi UU Perlindungan Data Pribadi (UU PDP) dalam mengelolanya. Data tidak boleh dijual atau dibagikan kepada pihak ketiga."]},{"title":"6. Pembayaran & Pengembalian Dana","body":["Biaya publikasi lowongan dihitung berdasarkan paket yang dipilih saat pemasangan dan dibayarkan di muka melalui mitra pembayaran Midtrans. Instruksi pembayaran berlaku selama 24 jam sejak transaksi dibuat; transaksi yang tidak dibayar dalam periode tersebut kedaluwarsa dan harus dibuat ulang.","Jika lowongan ditolak admin, pembayaran dikembalikan penuh secara otomatis ke metode pembayaran asli melalui mekanisme refund/pembatalan Midtrans.","Setelah lowongan disetujui dan ditayangkan, biaya publikasi tidak dapat dikembalikan dalam kondisi apa pun, termasuk lowongan yang dihentikan lebih awal oleh Pemberi Kerja, lowongan yang kedaluwarsa secara alami, atau lowongan yang dihapus karena pelanggaran setelah tayang."]},{"title":"7. Masa Tayang & Pengarsipan Lowongan","body":["Masa tayang lowongan mengikuti durasi paket yang dipilih. Setelah masa tayang berakhir, lowongan ditandai \"Ditutup\" dan halaman detailnya masih dapat diakses publik selama 90 hari, kemudian diarsipkan secara otomatis dari situs.","Pemberi Kerja dapat memeriksa status lowongan kapan pun melalui Link Kelola Lowongan."]},{"title":"8. Peran BaliKerja & Batasan Tanggung Jawab","body":["BaliKerja bertindak semata-mata sebagai perantara (marketplace) iklan lowongan dan tidak terlibat dalam proses seleksi, wawancara, maupun hubungan kerja antara Pemberi Kerja dan Pencari Kerja. Tidak ada hubungan kerja, kemitraan, atau keterwakilan apa pun antara BaliKerja dengan Pemberi Kerja.","Meskipun setiap lowongan melalui proses moderasi, BaliKerja tidak menjamin keabsahan penuh setiap Pemberi Kerja maupun keberhasilan mendapatkan pekerjaan. Pencari Kerja dianjurkan berhati-hati: pemberi kerja sungguhan tidak akan pernah meminta pembayaran untuk melamar. Laporkan lowongan mencurigakan melalui tombol \"Lapor\".","Sejauh diizinkan oleh hukum yang berlaku, total tanggung jawab BaliKerja atas kerugian apa pun dibatasi maksimal sebesar biaya publikasi yang telah dibayarkan oleh Pemberi Kerja dalam 12 bulan terakhir.","Platform disediakan \"sebagaimana adanya\". BaliKerja tidak menjamin layanan bebas gangguan dan dapat mengubah, menghentikan sementara, atau menghentikan fitur tertentu dengan atau tanpa pemberitahuan."]},{"title":"9. Penangguhan & Pengakhiran","body":["BaliKerja berhak membatasi, menangguhkan, atau menghentikan akses pengguna yang melanggar ketentuan ini, menipu, atau membahayakan pengguna lain, tanpa ganti rugi."]},{"title":"10. Perubahan Ketentuan","body":["BaliKerja dapat memperbarui ketentuan ini dari waktu ke waktu. Versi terbaru selalu tersedia di halaman ini, dan penggunaan Platform berkelanjutan dianggap sebagai persetujuan terhadap versi terbaru."]},{"title":"11. Hukum yang Berlaku & Kontak","body":["Ketentuan ini diatur dan ditafsirkan berdasarkan hukum Republik Indonesia. Sengketakan diselesaikan secara musyawarah; bila tidak tercapai, tunduk pada yurisdiksi pengadilan Indonesia.","Pertanyaan mengenai ketentuan ini dapat disampaikan melalui halaman Kontak atau kontak resmi yang tercantum di situs."]}]',
   '[{"title":"1. Definitions","body":["\"Platform\", \"we\", or \"BaliKerja\" means the BaliKerja website (including its domains and subdomains) that connects employers with job seekers in Bali, Indonesia.","\"Employer\" means an individual or entity that posts a vacancy on the Platform. \"Job Seeker\" means an individual who accesses or applies to vacancies through the Platform.","\"Manage Job Link\" means the private link given to the Employer to manage a listing and view applicant data."]},{"title":"2. Use of the Service","body":["Job Seekers can browse and apply to vacancies for free, with no registration. Paid services apply only to Employers posting vacancies.","By using the Platform, you confirm that you are at least 17 years old and have the legal capacity to be bound by these terms.","You agree not to use the Platform for any unlawful, misleading, or harmful purpose."]},{"title":"3. Posting Listings & Moderation","body":["Before a listing goes live, the Employer must complete the posting form, complete payment, and check the box agreeing to these Terms & Conditions. Paid listings enter the admin moderation queue.","BaliKerja may approve, request changes to, or reject any listing to keep the Platform safe and high quality. Rejected listings receive a full refund (see section 6).","Employers are fully responsible for the accuracy, legitimacy, and legality of the listing information, including salary, location, requirements, and application method. Listings must be for genuinely available positions."]},{"title":"4. Prohibited Listing Content","body":["Prohibited listings include: fake or misleading vacancies; any posting that asks job seekers for payment, a deposit, or product purchases; content violating Indonesian law; discrimination based on ethnicity, religion, gender, or disability; child labor; or MLM / get-rich-quick schemes with no clear job.","Violations may result in rejection without refund (in proven fraud cases), removal of a live listing, and blocking from the Platform."]},{"title":"5. Manage Job Link & Applicant Data","body":["The management link is secret and is the Employer''s only access to manage the listing and view the applicant list. It is sent to the email registered during posting â€” Employers must make sure the email entered is correct.","Employers are responsible for keeping the link confidential. Anyone holding the link can access applicant data, including CVs. BaliKerja is not liable for misuse caused by the Employer''s negligence.","Employers may use applicant data (name, contact, CV) only for recruiting for the related vacancy, and must comply with the Indonesian Personal Data Protection Law (UU PDP). Data must not be sold or shared with third parties."]},{"title":"6. Payments & Refunds","body":["Publication fees follow the package chosen at posting and are paid upfront through our payment partner Midtrans. Payment instructions are valid for 24 hours from transaction creation; unpaid transactions expire and must be recreated.","If an administrator rejects the listing, the payment is automatically refunded in full to the original payment method (via Midtrans refund or transaction cancellation).","Once a listing is approved and published, the fee is non-refundable under any circumstance, including early termination by the Employer, natural expiration, or removal for post-publication violations."]},{"title":"7. Listing Duration & Archiving","body":["A listing runs for the duration of the chosen package. After the window ends, the listing is marked \"Closed\"; its detail page remains publicly accessible for 90 days, after which it is automatically archived from the site.","Employers can check a listing''s status at any time via their Manage Job Link."]},{"title":"8. Role of BaliKerja & Limitation of Liability","body":["BaliKerja acts solely as an intermediary job-advertising marketplace and is not involved in the selection, interview, or employment relationship between Employers and Job Seekers. No employment, partnership, or agency relationship exists between BaliKerja and Employers.","Although every listing passes moderation, BaliKerja does not fully guarantee the legitimacy of every Employer or the success of any job search. Job Seekers should stay alert: a genuine employer will never ask you to pay to apply. Report suspicious listings using the \"Report\" button.","To the extent permitted by applicable law, BaliKerja''s total liability for any claim is limited to the publication fees actually paid by the Employer in the last 12 months.","The Platform is provided \"as is\". BaliKerja does not guarantee uninterrupted service and may change, suspend, or discontinue features with or without notice."]},{"title":"9. Suspension & Termination","body":["BaliKerja may restrict, suspend, or terminate access for users who violate these terms, commit fraud, or endanger other users, without compensation."]},{"title":"10. Changes to These Terms","body":["BaliKerja may update these terms from time to time. The latest version is always available on this page, and continued use of the Platform constitutes acceptance of the latest version."]},{"title":"11. Governing Law & Contact","body":["These terms are governed by and construed under the laws of the Republic of Indonesia. Disputes are resolved amicably first; otherwise they fall under the jurisdiction of Indonesian courts.","Questions about these terms can be sent via the Contact page or the official contact details listed on the site."]}]',
   true),
  ('privacy', 'Kebijakan Privasi', 'Privacy Policy',
   '[{"title":"1. Data yang Kami Kumpulkan","body":["Dari pemberi kerja: nama perusahaan, deskripsi lowongan, rentang gaji, nama/email/telepon kontak, situs web/Instagram perusahaan, dan logo (opsional).","Dari pencari kerja: tidak ada data pribadi yang wajib â€” tanpa registrasi, tanpa akun. Lamaran dikirim langsung ke pemberi kerja (WhatsApp/email) dan tidak melewati server kami.","Data teknis terbatas: alamat IP (untuk pembatasan laju spam) dan laporan lowongan yang Anda kirim."]},{"title":"2. Pembayaran","body":["Pembayaran diproses oleh Midtrans (penyedia pembayaran pihak ketiga). Kami tidak pernah menyimpan nomor kartu atau kredensial pembayaran Anda â€” hanya status transaksi dan ID pesanan."]},{"title":"3. Penggunaan Data","body":["Data kontak pemberi kerja ditampilkan pada lowongan agar pencari kerja dapat melamar, dan digunakan admin untuk verifikasi lowongan.","Kami tidak menjual atau membagikan data pribadi kepada pihak ketiga untuk pemasaran."]},{"title":"4. Penyimpanan & Retensi","body":["Lowongan yang ditutup tetap terlihat di situs publik hingga 90 hari, kemudian diarsipkan. Data transaksi disimpan untuk keperluan pembukuan dan rekonsiliasi pembayaran.","Anda dapat meminta penghapusan data kontak perusahaan dengan menghubungi kami."]},{"title":"5. Keamanan","body":["Akses admin dilindungi autentikasi dan pembatasan peran. Koneksi terenkripsi (HTTPS). Tautan pengelolaan lowongan menggunakan token acak yang sulit ditebak."]},{"title":"6. Hak Anda & Kontak","body":["Anda dapat meminta akses, koreksi, atau penghapusan data pribadi Anda dengan menghubungi kami melalui halaman Kontak."]}]',
   '[{"title":"1. Data We Collect","body":["From employers: company name, job description, salary range, contact name/email/phone, company website/Instagram, and optional logo.","From job seekers: no personal data is required â€” no registration, no account. Applications go directly to the employer (WhatsApp/email) and never pass through our servers.","Limited technical data: IP address (for spam rate-limiting) and any job reports you submit."]},{"title":"2. Payments","body":["Payments are processed by Midtrans (a third-party payment provider). We never store your card numbers or payment credentials â€” only the transaction status and order ID."]},{"title":"3. How Data Is Used","body":["Employer contact details are shown on the listing so job seekers can apply, and are used by administrators to verify listings.","We do not sell or share personal data with third parties for marketing."]},{"title":"4. Storage & Retention","body":["Closed listings remain visible on the public site for 90 days, then are archived. Transaction data is retained for bookkeeping and payment reconciliation.","You may request deletion of company contact data by contacting us."]},{"title":"5. Security","body":["Admin access is protected by authentication and role restrictions. All connections are encrypted (HTTPS). Job management links use unguessable random tokens."]},{"title":"6. Your Rights & Contact","body":["You may request access to, correction of, or deletion of your personal data by contacting us via the Contact page."]}]',
   true),
  ('faq', 'Pertanyaan Umum', 'FAQ',
   '[{"title":"Apakah BaliKerja gratis?","body":["Ya, 100% gratis untuk pencari kerja â€” tanpa registrasi, tanpa akun. Anda langsung melamar ke pemberi kerja via WhatsApp atau email."]},{"title":"Berapa biaya pasang lowongan?","body":["Paket dimulai dari Rp5.000 dengan masa tayang 90 hari. Ada juga paket unggulan untuk visibilitas lebih. Lihat semua paket di halaman Pasang Lowongan."]},{"title":"Berapa lama lowongan tayang?","body":["Setelah disetujui admin, lowongan tayang sesuai durasi paket (umumnya 90 hari). Setelah masa tayang berakhir, lowongan ditandai \"Ditutup\" dan tetap dapat dilihat di halaman detailnya hingga 90 hari."]},{"title":"Apakah dana dikembalikan jika lowongan ditolak?","body":["Ya. Jika admin menolak lowongan Anda, pembayaran dikembalikan penuh secara otomatis ke metode pembayaran asli. Jika lowongan disetujui dan tayang, biaya tidak dapat dikembalikan."]},{"title":"Kapan lowongan saya ditayangkan?","body":["Admin meninjau setiap lowongan yang dibayar, umumnya dalam hitungan jam setelah pembayaran. Anda bisa memantau statusnya kapan pun lewat tautan pengelolaan yang Anda terima setelah memasang lowongan."]},{"title":"Bagaimana saya tahu lowongan ini asli?","body":["Semua lowongan ditinjau admin sebelum tayang, dan lowongan yang melanggar aturan ditolak. Tetap gunakan kehati-hatian: pemberi kerja sungguhan tidak akan meminta Anda membayar untuk melamar. Gunakan tombol \"Lapor\" jika menemukan lowongan mencurigakan."]},{"title":"Saya kehilangan tautan pengelolaan, bagaimana?","body":["Hubungi kami melalui halaman Kontak dengan menyertakan email dan nomor telepon yang Anda gunakan saat memasang lowongan, serta judul lowongannya."]}]',
   '[{"title":"Is BaliKerja free?","body":["Yes, 100% free for job seekers â€” no registration, no account. You apply directly to the employer via WhatsApp or email."]},{"title":"How much does it cost to post a job?","body":["Packages start from IDR 5,000 with a 30-day listing window. Featured packages are available for extra visibility. See all packages on the Post a Job page."]},{"title":"How long is a job listed?","body":["After admin approval, the listing runs for the package duration (usually 90 days). When the window ends, the listing is marked \"Closed\" and stays viewable on its detail page for 90 days."]},{"title":"Do I get a refund if my job is rejected?","body":["Yes. If an administrator rejects your listing, the payment is automatically refunded in full to the original payment method. Once approved and published, the fee is non-refundable."]},{"title":"When will my job go live?","body":["Admins review every paid listing, usually within hours of payment. You can track the status any time via the management link you received when posting."]},{"title":"How do I know a job is legitimate?","body":["Every listing is reviewed by an administrator before it goes live, and rule-breaking listings are rejected. Still, be careful: a real employer will never ask you to pay to apply. Use the \"Report\" button if a listing looks suspicious."]},{"title":"I lost my management link â€” what now?","body":["Contact us via the Contact page with the email and phone number you used when posting, plus the job title."]}]',
   true)
on conflict (slug) do nothing;

-- ============================================================================
-- Search RPC (migration 035) â€” filtering, ranking and pagination in SQL.
-- See supabase/migrations/035_search_jobs_rpc.sql for the full rationale.
-- ============================================================================
-- ============================================================================
-- 035 â€” One search RPC: filter, rank and paginate published jobs in SQL.
--
-- WHY
-- ---
-- `/jobs?q=â€¦` used to fetch up to 100 rows and let the browser filter, sort
-- and paginate them. That put the whole result set in the Worker's memory and
-- CPU budget on every request (measured 57â€“1054 ms CPU per invocation) and
-- made the page's "N jobs found" count wrong whenever a filter was applied.
--
-- This migration adds `public.search_jobs(...)`, which does the filtering,
-- the ranking and the pagination inside PostgreSQL, so the Worker only ever
-- receives the 24 rows it is about to render.
--
-- The function is SECURITY INVOKER (the default): it runs with the caller's
-- rights, so the existing row-level security policies still apply and a
-- `DRAFT` or expired job can never be returned. The visibility rule is
-- therefore written ONCE, in the RLS policy, and not duplicated here.
--
-- SEARCH SEMANTICS
-- ----------------
-- * One text-search configuration, `simple`, used for BOTH the stored vector
--   and the query. The stored `search_vector` column is built with
--   `to_tsvector('simple', â€¦)` (migrations 025/034), so the query MUST use
--   the same configuration: PostgREST's default is `english`, which stems
--   ("bartender" -> "bartend") and therefore never matches the unstemmed
--   `simple` lexemes. Mixing the two silently returns zero rows.
-- * Comma-separated keywords are OR-ed ("chef,barista" matches either).
--   A plain word is AND-ed with the rest of the query, which is the
--   PostgreSQL convention and what `websearch_to_tsquery` does.
-- * Ranking is `ts_rank_cd` over the stored vector, so a job whose TITLE
--   matches outranks one that only matches in its description.
--
-- The vector is the plain `search_vector` column, not a second weighted
-- column: a second tsvector would double the GIN index and the write cost
-- for every job insert, and the ranking difference is not worth that at
-- this scale. Weighting would need the vector rebuilt (a full table
-- rewrite), so it is deliberately left out of this migration.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- The search function.
--
-- Parameters mirror the filter state of the /jobs page:
--   p_keyword    the raw search box value (may be empty)
--   p_location   a location slug (the regency), or NULL for all
--   p_area       an area within that location, or NULL for all
--   p_category   a category slug, or NULL for all
--   p_type       a job type name, or NULL for all
--   p_work_mode  'onsite' | 'hybrid' | 'remote', or NULL for all
--   p_experience an experience level, or NULL for all
--   p_education  an education level, or NULL for all
--   p_featured   true to keep only featured/premium placements
--   p_sort       'recommended' | 'newest' | 'salary_high' | 'salary_low'
--   p_limit      rows to return (clamped to 1..100)
--   p_offset     rows to skip (clamped to >= 0)
--
-- The return value carries the total number of matches alongside the page,
-- so the page can render "N jobs found" and the pager without a second
-- query. The count is taken with `count(*) over ()`, which is computed over
-- the whole result set in the same scan.
-- ---------------------------------------------------------------------------
-- ---------------------------------------------------------------------------
-- Normalises one multi-select filter into a text[].
--
-- The filter panel sends an array; an EMPTY selection means "no filter", not
-- "match nothing". Dropping NULL and empty entries, and returning NULL for
-- an empty result, lets the query test the filter with one `is null` check.
-- ---------------------------------------------------------------------------
create or replace function public.search_filter_array(p_values text[])
returns text[]
language sql
immutable
parallel safe
as $$
  select nullif(
    (select array_agg(v)
       from unnest(coalesce(p_values, '{}'::text[])) as v
      where v is not null and btrim(v) <> ''),
    '{}'::text[]
  );
$$;
-- ---------------------------------------------------------------------------
-- The search function.
--
-- Parameters mirror the filter state of the /jobs page. The multi-select
-- filters take arrays, because the filter panel lets a visitor pick several
-- locations, categories, types, â€¦ at once.
--
--   p_keyword    the raw search box value (may be empty)
--   p_locations  location slugs (the regency), or NULL for all
--   p_areas      area names, or NULL for all
--   p_categories category slugs, or NULL for all
--   p_types      job type names, or NULL for all
--   p_work_modes 'onsite' | 'hybrid' | 'remote', or NULL for all
--   p_experience experience levels, or NULL for all
--   p_education  education levels, or NULL for all
--   p_featured   true to keep only featured/premium placements
--   p_sort       'recommended' | 'newest' | 'salary_high' | 'salary_low'
--   p_limit      rows to return (clamped to 1..100)
--   p_offset     rows to skip (clamped to >= 0)
--
-- The return value carries the total number of matches alongside the page,
-- so the page can render "N jobs found" and the pager without a second
-- query. The count is taken with `count(*) over ()`, which is computed over
-- the whole result set in the same scan.
-- ---------------------------------------------------------------------------
create or replace function public.search_jobs(
  p_keyword    text default null,
  p_locations  text[] default null,
  p_areas      text[] default null,
  p_categories text[] default null,
  p_types      text[] default null,
  p_work_modes text[] default null,
  p_experience text[] default null,
  p_education  text[] default null,
  p_featured   boolean default false,
  p_sort       text default 'recommended',
  p_limit      int default 24,
  p_offset     int default 0
)
returns table (
  id                uuid,
  slug              text,
  title             text,
  extra_titles      text[],
  company_name      text,
  company_logo_url  text,
  salary_min        integer,
  salary_max        integer,
  salary_visible    boolean,
  experience        text,
  education         text,
  positions         integer,
  work_mode         text,
  deadline          date,
  area              text,
  apply_whatsapp    text,
  apply_web         boolean,
  publication_start timestamptz,
  created_at        timestamptz,
  category_slugs    text[],
  skills            text[],
  featured_end      timestamptz,
  package_tier      text,
  category_name     text,
  category_slug     text,
  type_name         text,
  location_name     text,
  total_count       bigint
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  -- Every filter is normalised once, here, so the query below reads plainly.
  v_keyword    text := nullif(btrim(coalesce(p_keyword, '')), '');
  v_locations  text[] := public.search_filter_array(p_locations);
  v_areas      text[] := public.search_filter_array(p_areas);
  v_categories text[] := public.search_filter_array(p_categories);
  v_types      text[] := public.search_filter_array(p_types);
  v_work_modes text[] := public.search_filter_array(p_work_modes);
  v_experience text[] := public.search_filter_array(p_experience);
  v_education  text[] := public.search_filter_array(p_education);
  v_sort       text := lower(coalesce(p_sort, 'recommended'));
  v_limit      int  := greatest(1, least(coalesce(p_limit, 24), 100));
  v_offset     int  := greatest(0, coalesce(p_offset, 0));
  v_tsq        tsquery;
begin
  -- The query. `simple` matches the stored vector (migrations 025/034).
  --
  -- `websearch_to_tsquery` never raises: it silently ignores anything it
  -- cannot parse, so a hostile or malformed keyword can never fail the
  -- query (the defect that used to render the 404 view). It also understands
  -- the `OR` operator and quoted phrases, which is what visitors expect.
  --
  -- Comma-separated keywords are OR-ed by rewriting the comma into the
  -- websearch `OR` operator, so "chef,barista" matches either keyword.
  -- The rewrite happens on the VALUE, never on a filter string, so it cannot
  -- break out of the filter grammar.
  if v_keyword is not null then
    v_tsq := websearch_to_tsquery('simple', replace(v_keyword, ',', ' OR '));
  end if;

  return query
  select
    j.id, j.slug, j.title, j.extra_titles, j.company_name, j.company_logo_url,
    j.salary_min, j.salary_max, j.salary_visible, j.experience, j.education,
    j.positions, j.work_mode, j.deadline, j.area, j.apply_whatsapp,
    j.apply_web, j.publication_start, j.created_at, j.category_slugs, j.skills,
    j.featured_end,
    pkg.tier   as package_tier,
    cat.name   as category_name,
    cat.slug   as category_slug,
    typ.name   as type_name,
    loc.name   as location_name,
    count(*) over () as total_count
  from public.jobs j
  left join public.job_packages  pkg on pkg.id = j.package_id
  left join public.job_categories cat on cat.id = j.category_id
  left join public.job_types      typ on typ.id = j.type_id
  left join public.job_locations  loc on loc.id = j.location_id
  where
    -- RLS (security invoker) already restricts this to published, unexpired
    -- jobs. The explicit status check below is a belt-and-braces guard so the
    -- function is still correct if it is ever called with a role that has
    -- broader rights.
    j.status = 'PUBLISHED'
    and (v_tsq is null or j.search_vector @@ v_tsq)
    -- Location: the regency itself, OR an area inside it (a job in "Ubud"
    -- is listed on the Gianyar page even when its regency row says
    -- something else). Both branches are needed.
    and (
      v_locations is null
      or loc.slug = any(v_locations)
      or (v_areas is not null and j.area = any(v_areas))
    )
    and (v_areas is null or j.area = any(v_areas))
    -- Category: the modern multi-category set, or the legacy single category.
    -- The legacy branch only matches rows written before migration 026, so
    -- dropping it would silently hide them.
    and (
      v_categories is null
      or j.category_slugs && v_categories
      or (
        coalesce(array_length(j.category_slugs, 1), 0) = 0
        and cat.slug = any(v_categories)
      )
    )
    and (v_types is null or typ.name = any(v_types))
    and (v_work_modes is null or j.work_mode = any(v_work_modes))
    and (v_experience is null or j.experience = any(v_experience))
    and (v_education is null or j.education = any(v_education))
    -- "Featured only" keeps the placements whose paid window is still open
    -- AND that were actually paid for: `featured_end` alone would promote a
    -- BASIC row, and the tier alone would resurrect an expired placement.
    and (
      not coalesce(p_featured, false)
      or (j.featured_end > now() and pkg.tier in ('premium', 'featured'))
    )
  order by
    -- "Recommended": paid placements first, then newest. The tier is the one
    -- DISPLAYED, which is the purchased tier only while its window is open
    -- (the same rule as effectiveTier() in the app), so an expired placement
    -- does not keep its pin.
    case when v_sort = 'recommended' then
      case
        when j.featured_end > now() and pkg.tier = 'premium' then 0
        when j.featured_end > now() and pkg.tier = 'featured' then 1
        else 2
      end
    end asc nulls last,
    -- Relevance first for the keyword search: a title match outranks a
    -- description match.
    case when v_sort = 'recommended' and v_tsq is not null
      then ts_rank_cd(j.search_vector, v_tsq) end desc nulls last,
    case when v_sort = 'newest' then j.publication_start end desc nulls last,
    case when v_sort = 'salary_high' then coalesce(j.salary_max, 0) end desc nulls last,
    case when v_sort = 'salary_low' then coalesce(j.salary_min, 2147483647) end asc nulls last,
    j.publication_start desc nulls last,
    j.created_at desc nulls last,
    j.id
  limit v_limit offset v_offset;
end;
$$;

/* ========================== migrations/002_package_copy.sql ========================== */
-- Migration 002: CMS-configurable package copy (Â§3, Â§54)
-- Run in Supabase SQL Editor after 001 (or full schema.sql on fresh projects).
alter table public.job_packages add column if not exists tagline text not null default '';
alter table public.job_packages add column if not exists features text[] not null default '{}';

update public.job_packages set tagline='Standard listing', features=array['Standard listing','Search visibility','Job detail page','30 days live'] where code='BASIC';
update public.job_packages set tagline='7 days featured', features=array['Featured badge','Priority placement','Homepage featured section','7 days featured, then standard'] where code='FEATURED';
update public.job_packages set tagline='30 days featured', features=array['Priority placement','Featured badge','Highlighted card','Homepage premium section','30 days featured'] where code='PREMIUM';

/* ========================== migrations/003_automation.sql ========================== */
-- Migration 003: Job/payment expiration automation (Â§48, Â§49)
-- Run in Supabase SQL Editor after 001/002.
--
-- This is an OPTIONAL belt-and-braces automation: the Next.js app already
-- expires due jobs via GET /api/cron/maintenance (Vercel Cron, vercel.json).
-- This migration makes the database self-expiring even if that endpoint is
-- unreachable, using the pg_cron extension (enable Database > Extensions >
-- pg_cron in the Supabase dashboard first).

-- Expiration function: PUBLISHED jobs past publication_end â†’ EXPIRED (Â§48).
-- Records are kept (never deleted) for history/analytics (Â§48).
create or replace function public.expire_due_jobs()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  expired_count integer;
begin
  with expired as (
    update public.jobs
       set status = 'EXPIRED',
           updated_at = now()
     where status = 'PUBLISHED'
       and publication_end is not null
       and publication_end <= now()
    returning id
  )
  select count(*) into expired_count from expired;
  return expired_count;
end;
$$;

-- pg_cron schedule (hourly). Guards tolerate missing/unavailable pg_cron:
-- the inner command uses $cmd$...$cmd$ so it does not collide with the
-- outer do $$ ... $$ block.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    perform cron.schedule(
      'balikerja-expiry',
      '0 * * * *',
      $cmd$select public.expire_due_jobs();$cmd$
    );
  end if;
exception
  when others then
    raise notice 'pg_cron not scheduled (enable the extension in the dashboard): %', SQLERRM;
end $$;

/* ========================== migrations/004_moderation_requests.sql ========================== */
-- Migration 004: moderation "request changes" state (Â§29)
-- Run in Supabase SQL Editor (after 001-003) â€” adds CHANGES_REQUESTED to job_status.
alter type public.job_status add value if not exists 'CHANGES_REQUESTED';

/* ========================== migrations/005_risk_flags.sql ========================== */
-- Migration 005: Anti-scam risk flags (Â§26) + moderation review metadata
-- Run in Supabase SQL Editor (after 001-004).

-- Risk flag severity
do $$ begin
  create type public.risk_severity as enum ('LOW', 'MEDIUM', 'HIGH');
exception when duplicate_object then null; end $$;

-- Risk flag records (auto-detected signals + manual admin flags)
create table if not exists public.risk_flags (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references public.jobs(id) on delete cascade,
  flag        text not null,                 -- e.g. HIGH_SALARY, SUSPICIOUS_URL, MANUAL_FLAG
  severity    public.risk_severity not null default 'MEDIUM',
  detail      text,                          -- human-readable explanation
  auto_detected boolean not null default true,
  created_at  timestamptz not null default now()
);
create index if not exists idx_risk_flags_job on public.risk_flags(job_id);

-- Extend risk_flags with admin-resolution tracking
alter table public.risk_flags
  add column if not exists resolved boolean not null default false,
  add column if not exists resolved_by uuid references public.admins(id),
  add column if not exists resolved_at timestamptz;

-- Auto-detect risk signals for a job (Â§26). Returns JSON array of {flag, severity, detail}.
create or replace function public.detect_risk_flags(p_job_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  job_rec record;
  sub_rec record;
  flags jsonb := '[]'::jsonb;
  max_salary integer;
begin
  select j.*, s.contact_email, s.contact_phone, s.contact_name
    into job_rec
    from public.jobs j
    left join public.job_submissions s on s.job_id = j.id
    where j.id = p_job_id;

  if job_rec is null then return flags; end if;

  -- Very high salary (above 50 juta is suspicious for most Bali jobs)
  if job_rec.salary_max is not null and job_rec.salary_max > 50000000 then
    flags := flags || jsonb_build_object('flag','HIGH_SALARY','severity','MEDIUM','detail','Gaji maksimum di atas Rp50 juta');
  end if;
  if job_rec.salary_min is not null and job_rec.salary_min > 100000000 then
    flags := flags || jsonb_build_object('flag','VERY_HIGH_SALARY','severity','HIGH','detail','Gaji minimum di atas Rp100 juta');
  end if;

  -- Excessive capitalization in title (>60% uppercase)
  if job_rec.title is not null and length(job_rec.title) > 5 then
    if (length(regexp_replace(job_rec.title, '[^A-Z]', '', 'g'))::float / greatest(length(job_rec.title),1)::float) > 0.6 then
      flags := flags || jsonb_build_object('flag','EXCESSIVE_CAPS','severity','LOW','detail','Judul menggunakan terlalu banyak huruf kapital');
    end if;
  end if;

  -- Suspicious email domain (free providers are lower risk but notable)
  if job_rec.contact_email is not null and job_rec.contact_email ~* '@(guerrillamail|tempmail|10minutemail|mailinator)\.' then
    flags := flags || jsonb_build_object('flag','SUSPICIOUS_EMAIL_DOMAIN','severity','HIGH','detail','Domain email sekali pakai terdeteksi');
  end if;

  -- Duplicate detection: same title already exists
  if exists (select 1 from public.jobs j2 where j2.id <> job_rec.id and lower(j2.title) = lower(job_rec.title) and j2.status in ('PUBLISHED','PENDING_REVIEW')) then
    flags := flags || jsonb_build_object('flag','DUPLICATE_TITLE','severity','MEDIUM','detail','Judul sama sudah ada di lowongan lain');
  end if;

  -- Repeated submissions from same contact email
  if exists (select 1 from public.job_submissions s2 where s2.contact_email = job_rec.contact_email and s2.job_id <> job_rec.id) then
    flags := flags || jsonb_build_object('flag','REPEATED_POSTER','severity','LOW','detail','Email yang sama pernah mengirim lowongan lain');
  end if;

  return flags;
end;
$$;

/* ========================== migrations/007_midtrans_transaction_refs.sql ========================== */
-- Migration 007: persist Midtrans transaction identifiers on payments (Â§6, Â§77, Â§78)
-- Run in Supabase SQL Editor on an existing live project (schema.sql covers fresh setups).
-- provider_ref   : the Snap session token returned by POST /snap/v1/transactions
--                  (used as the refund/status reference for Snap-created transactions)
-- transaction_id : Midtrans' real transaction id, captured from status/webhook
--                  (the correct key for later /v2 status + refund calls).
alter table public.payments add column if not exists provider_ref text;
alter table public.payments add column if not exists transaction_id text;

/* ========================== migrations/008_closed_jobs.sql ========================== */
-- 008: Closed jobs stay publicly readable (detail pages show "closed" state)
-- until they are archived (REMOVED) by the 90-day retention job.
drop policy if exists "public read closed jobs" on public.jobs;
create policy "public read closed jobs" on public.jobs
  for select using (status = 'EXPIRED');

/* ========================== migrations/009_companies_public_read.sql ========================== */
-- 009: Public company pages (Â§57) â€” allow reading non-blacklisted companies.
drop policy if exists "public read companies" on public.companies;
create policy "public read companies" on public.companies
  for select using (not is_blacklisted);

/* ========================== migrations/010_announcement_banners.sql ========================== */
-- 010: Announcement marquee banners â€” configurable running-text promos.
-- Rendered as a scrolling ticker at the very top of the public site.
-- Managed from /admin/cms/announcements. Admin CRUD uses the service role
-- (supabaseAdmin), so only a public-read RLS policy is needed (matches banners).

create table if not exists public.announcement_banners (
  id          uuid primary key default gen_random_uuid(),
  text_id     text not null,                      -- Indonesian text (ticker copy)
  text_en     text not null default '',            -- English text â€” blank falls back to text_id
  link_url    text,                                -- optional destination when clicked
  is_active   boolean not null default true,
  speed       text not null default 'normal',      -- slow | normal | fast
  style       text not null default 'default',     -- default | highlight | urgent
  starts_at   timestamptz,                         -- optional scheduling window
  ends_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.announcement_banners enable row level security;

create index if not exists idx_announcement_active on public.announcement_banners(is_active, starts_at, ends_at);

-- Public read: only active announcements are exposed to the site.
drop policy if exists "public read announcement banners" on public.announcement_banners;
create policy "public read announcement banners" on public.announcement_banners
  for select using (is_active);

/* ========================== migrations/011_web_apply_cv.sql ========================== */
-- ===========================================================================
-- 011 â€” Apply-via-website (CV upload) + Daily Worker job type
-- ===========================================================================

-- New job type
insert into public.job_types (name, sort_order) values ('Daily Worker', 7)
on conflict (name) do nothing;

-- Employers can let applicants apply directly on the site with a CV upload
alter table public.jobs add column if not exists apply_web boolean not null default false;

-- Replace the method-based click-tracking table with full applicant records
-- (name/email/phone/note + CV path). The old table is no longer written by the
-- app; drop it so its `method in ('whatsapp','email','url')` semantics don't
-- confuse the new on-site apply flow.
drop table if exists public.job_applications;

create table if not exists public.job_seeker_applications (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references public.jobs(id) on delete cascade,
  full_name   text not null,
  email       text not null,
  phone       text not null default '',
  note        text not null default '',
  cv_path     text not null,
  cv_name     text not null default '',
  status      text not null default 'NEW',
  created_at  timestamptz not null default now()
);
create index if not exists idx_seeker_apps_job on public.job_seeker_applications(job_id, created_at);

-- Private bucket for CVs (served only via server-generated signed URLs)
insert into storage.buckets (id, name, public) values ('cvs', 'cvs', false)
on conflict (id) do nothing;

-- Reads/writes of applicant rows + CV objects happen server-side through the
-- service-role key, so lock both tables/objects down to admins. RLS is
-- enabled on the table below; no GRANT to anon/authenticated is issued.
alter table public.job_seeker_applications enable row level security;

drop policy if exists "admin read seeker applications" on public.job_seeker_applications;
create policy "admin read seeker applications" on public.job_seeker_applications
  for select to authenticated using (public.is_admin());

/* ========================== migrations/012_apply_contact_optional.sql ========================== */
-- ===========================================================================
-- 012 â€” Make applicant email/phone optional (at least one contact required)
-- ===========================================================================

alter table public.job_seeker_applications alter column email drop not null;
alter table public.job_seeker_applications alter column phone drop not null;

/* ========================== migrations/013_package_promo.sql ========================== */
-- 013: Package promo pricing (owner request 2026-09-10) â€” optional discount
-- shown on package cards. Admin can fill ONE of:
--   promo_price_idr : exact discounted price (must be < price_idr)
--   promo_percent   : discount percentage 1-99 (final price = round(price * (100-pct)/100))
-- If both are filled the explicit promo price wins. Both NULL = no promo.
alter table public.job_packages
  add column if not exists promo_price_idr integer,
  add column if not exists promo_percent   integer;

alter table public.job_packages
  drop constraint if exists job_packages_promo_price_check;
alter table public.job_packages
  add constraint job_packages_promo_price_check
    check (promo_price_idr is null or (promo_price_idr >= 0 and promo_price_idr < price_idr));

alter table public.job_packages
  drop constraint if exists job_packages_promo_percent_check;
alter table public.job_packages
  add constraint job_packages_promo_percent_check
    check (promo_percent is null or (promo_percent > 0 and promo_percent < 100));

/* ========================== migrations/014_settings_rls.sql ========================== */
-- Â§014: Enable RLS + public read for cms_settings / system_settings
-- The anon client (used by getPublicSettings) was silently failing because
-- these tables had no RLS policy and no GRANT, so logo / favicon / all
-- settings were never returned to the public site.

alter table public.cms_settings       enable row level security;
alter table public.system_settings    enable row level security;

drop policy if exists "public read cms_settings" on public.cms_settings;
create policy "public read cms_settings" on public.cms_settings
  for select using (true);

drop policy if exists "public read system_settings" on public.system_settings;
create policy "public read system_settings" on public.system_settings
  for select using (true);

/* ========================== migrations/015_legal_pages_seed.sql ========================== */
-- ---------------------------------------------------------------------------
-- Â§015: Seed the three legal pages (terms / privacy / faq) with the platform
-- default content, generated from web/components/legal/legal-view.tsx via
-- scripts/gen-legal-seed.mjs (single source of truth).
-- Idempotent: existing rows (admin-edited content) are never overwritten.
-- ---------------------------------------------------------------------------
insert into public.cms_pages (slug, title_id, title_en, body_id, body_en, is_published)
values
  ('terms', 'Syarat & Ketentuan', 'Terms & Conditions',
   '[{"title":"1. Definisi","body":["\"Platform\", \"kami\", atau \"BaliKerja\" adalah situs web BaliKerja (termasuk domain dan subdomainnya) yang menghubungkan pemberi kerja dengan pencari kerja di wilayah Bali, Indonesia.","\"Pemberi Kerja\" adalah individu atau badan usaha yang memasang lowongan kerja di Platform. \"Pencari Kerja\" adalah individu yang mengakses atau melamar lowongan melalui Platform.","\"Link Kelola Lowongan\" adalah tautan privat yang diberikan kepada Pemberi Kerja untuk mengelola lowongan dan melihat data pelamar."]},{"title":"2. Penggunaan Layanan","body":["Pencari Kerja dapat mengakses dan melamar lowongan secara gratis tanpa registrasi. Layanan berbayar hanya berlaku untuk Pemberi Kerja yang memasang lowongan.","Dengan menggunakan Platform, Anda menyatakan setidaknya berusia 17 tahun dan memiliki kapasitas hukum untuk mengikatkan diri pada ketentuan ini.","Anda setuju untuk tidak menggunakan Platform untuk tujuan yang melanggar hukum, menyesatkan, atau merugikan pengguna lain."]},{"title":"3. Pemasangan Lowongan & Proses Moderasi","body":["Sebelum lowongan ditayangkan, Pemberi Kerja wajib mengisi formulir pemasangan lengkap, menyelesaikan pembayaran, dan mencentang persetujuan Syarat & Ketentuan. Lowongan yang telah dibayar masuk ke antrean moderasi admin.","BaliKerja berhak menyetujui, meminta perubahan, atau menolak lowongan apa pun demi menjaga kualitas dan keamanan Platform. Lowongan yang ditolak akan dana dikembalikan penuh (lihat bagian 6).","Pemberi Kerja bertanggung jawab penuh atas keakuratan, keabsahan, dan legalitas informasi lowongan, termasuk gaji, lokasi, persyaratan, dan metode lamaran. Lowongan harus untuk posisi yang benar-benar tersedia."]},{"title":"4. Larangan Konten Lowongan","body":["Dilarang memasang lowongan yang: fiktif atau menyesatkan; meminta pembayaran, deposit, atau pembelian produk dari pencari kerja dalam bentuk apa pun; melanggar hukum Republik Indonesia; diskriminatif berdasarkan SARA, jenis kelamin, atau status disabilitas; melibatkan pekerja di bawah umur; atau mengandung skema multi-level marketing / penghasilan cepat tanpa pekerjaan jelas.","Pelanggaran dapat berakibat penolakan lowongan tanpa refund (jika terbukti penipuan), penghapusan lowongan yang sedang tayang, dan pemblokiran dari Platform."]},{"title":"5. Link Kelola Lowongan & Data Pelamar","body":["Tautan pengelolaan bersifat rahasia dan menjadi satu-satunya akses Pemberi Kerja untuk mengelola lowongan serta melihat daftar pelamar. Tautan ini dikirim ke email yang didaftarkan saat pemasangan â€” Pemberi Kerja wajib memastikan email yang dimasukkan benar.","Pemberi Kerja bertanggung jawab menjaga kerahasiaan tautan. Siapa pun yang memiliki tautan dapat mengakses data pelamar, termasuk CV. BaliKerja tidak bertanggung jawab atas penyalahgunaan akibat kelalaian Pemberi Kerja.","Pemberi Kerja hanya boleh menggunakan data pelamar (nama, kontak, CV) untuk keperluan rekrutmen lowongan terkait, dan wajib mematuhi UU Perlindungan Data Pribadi (UU PDP) dalam mengelolanya. Data tidak boleh dijual atau dibagikan kepada pihak ketiga."]},{"title":"6. Pembayaran & Pengembalian Dana","body":["Biaya publikasi lowongan dihitung berdasarkan paket yang dipilih saat pemasangan dan dibayarkan di muka melalui mitra pembayaran Midtrans. Instruksi pembayaran berlaku selama 24 jam sejak transaksi dibuat; transaksi yang tidak dibayar dalam periode tersebut kedaluwarsa dan harus dibuat ulang.","Jika lowongan ditolak admin, pembayaran dikembalikan penuh secara otomatis ke metode pembayaran asli melalui mekanisme refund/pembatalan Midtrans.","Setelah lowongan disetujui dan ditayangkan, biaya publikasi tidak dapat dikembalikan dalam kondisi apa pun, termasuk lowongan yang dihentikan lebih awal oleh Pemberi Kerja, lowongan yang kedaluwarsa secara alami, atau lowongan yang dihapus karena pelanggaran setelah tayang."]},{"title":"7. Masa Tayang & Pengarsipan Lowongan","body":["Masa tayang lowongan mengikuti durasi paket yang dipilih. Setelah masa tayang berakhir, lowongan ditandai \"Ditutup\" dan halaman detailnya masih dapat diakses publik selama 90 hari, kemudian diarsipkan secara otomatis dari situs.","Pemberi Kerja dapat memeriksa status lowongan kapan pun melalui Link Kelola Lowongan."]},{"title":"8. Peran BaliKerja & Batasan Tanggung Jawab","body":["BaliKerja bertindak semata-mata sebagai perantara (marketplace) iklan lowongan dan tidak terlibat dalam proses seleksi, wawancara, maupun hubungan kerja antara Pemberi Kerja dan Pencari Kerja. Tidak ada hubungan kerja, kemitraan, atau keterwakilan apa pun antara BaliKerja dengan Pemberi Kerja.","Meskipun setiap lowongan melalui proses moderasi, BaliKerja tidak menjamin keabsahan penuh setiap Pemberi Kerja maupun keberhasilan mendapatkan pekerjaan. Pencari Kerja dianjurkan berhati-hati: pemberi kerja sungguhan tidak akan pernah meminta pembayaran untuk melamar. Laporkan lowongan mencurigakan melalui tombol \"Lapor\".","Sejauh diizinkan oleh hukum yang berlaku, total tanggung jawab BaliKerja atas kerugian apa pun dibatasi maksimal sebesar biaya publikasi yang telah dibayarkan oleh Pemberi Kerja dalam 12 bulan terakhir.","Platform disediakan \"sebagaimana adanya\". BaliKerja tidak menjamin layanan bebas gangguan dan dapat mengubah, menghentikan sementara, atau menghentikan fitur tertentu dengan atau tanpa pemberitahuan."]},{"title":"9. Penangguhan & Pengakhiran","body":["BaliKerja berhak membatasi, menangguhkan, atau menghentikan akses pengguna yang melanggar ketentuan ini, menipu, atau membahayakan pengguna lain, tanpa ganti rugi."]},{"title":"10. Perubahan Ketentuan","body":["BaliKerja dapat memperbarui ketentuan ini dari waktu ke waktu. Versi terbaru selalu tersedia di halaman ini, dan penggunaan Platform berkelanjutan dianggap sebagai persetujuan terhadap versi terbaru."]},{"title":"11. Hukum yang Berlaku & Kontak","body":["Ketentuan ini diatur dan ditafsirkan berdasarkan hukum Republik Indonesia. Sengketakan diselesaikan secara musyawarah; bila tidak tercapai, tunduk pada yurisdiksi pengadilan Indonesia.","Pertanyaan mengenai ketentuan ini dapat disampaikan melalui halaman Kontak atau kontak resmi yang tercantum di situs."]}]',
   '[{"title":"1. Definitions","body":["\"Platform\", \"we\", or \"BaliKerja\" means the BaliKerja website (including its domains and subdomains) that connects employers with job seekers in Bali, Indonesia.","\"Employer\" means an individual or entity that posts a vacancy on the Platform. \"Job Seeker\" means an individual who accesses or applies to vacancies through the Platform.","\"Manage Job Link\" means the private link given to the Employer to manage a listing and view applicant data."]},{"title":"2. Use of the Service","body":["Job Seekers can browse and apply to vacancies for free, with no registration. Paid services apply only to Employers posting vacancies.","By using the Platform, you confirm that you are at least 17 years old and have the legal capacity to be bound by these terms.","You agree not to use the Platform for any unlawful, misleading, or harmful purpose."]},{"title":"3. Posting Listings & Moderation","body":["Before a listing goes live, the Employer must complete the posting form, complete payment, and check the box agreeing to these Terms & Conditions. Paid listings enter the admin moderation queue.","BaliKerja may approve, request changes to, or reject any listing to keep the Platform safe and high quality. Rejected listings receive a full refund (see section 6).","Employers are fully responsible for the accuracy, legitimacy, and legality of the listing information, including salary, location, requirements, and application method. Listings must be for genuinely available positions."]},{"title":"4. Prohibited Listing Content","body":["Prohibited listings include: fake or misleading vacancies; any posting that asks job seekers for payment, a deposit, or product purchases; content violating Indonesian law; discrimination based on ethnicity, religion, gender, or disability; child labor; or MLM / get-rich-quick schemes with no clear job.","Violations may result in rejection without refund (in proven fraud cases), removal of a live listing, and blocking from the Platform."]},{"title":"5. Manage Job Link & Applicant Data","body":["The management link is secret and is the Employer''s only access to manage the listing and view the applicant list. It is sent to the email registered during posting â€” Employers must make sure the email entered is correct.","Employers are responsible for keeping the link confidential. Anyone holding the link can access applicant data, including CVs. BaliKerja is not liable for misuse caused by the Employer''s negligence.","Employers may use applicant data (name, contact, CV) only for recruiting for the related vacancy, and must comply with the Indonesian Personal Data Protection Law (UU PDP). Data must not be sold or shared with third parties."]},{"title":"6. Payments & Refunds","body":["Publication fees follow the package chosen at posting and are paid upfront through our payment partner Midtrans. Payment instructions are valid for 24 hours from transaction creation; unpaid transactions expire and must be recreated.","If an administrator rejects the listing, the payment is automatically refunded in full to the original payment method (via Midtrans refund or transaction cancellation).","Once a listing is approved and published, the fee is non-refundable under any circumstance, including early termination by the Employer, natural expiration, or removal for post-publication violations."]},{"title":"7. Listing Duration & Archiving","body":["A listing runs for the duration of the chosen package. After the window ends, the listing is marked \"Closed\"; its detail page remains publicly accessible for 90 days, after which it is automatically archived from the site.","Employers can check a listing''s status at any time via their Manage Job Link."]},{"title":"8. Role of BaliKerja & Limitation of Liability","body":["BaliKerja acts solely as an intermediary job-advertising marketplace and is not involved in the selection, interview, or employment relationship between Employers and Job Seekers. No employment, partnership, or agency relationship exists between BaliKerja and Employers.","Although every listing passes moderation, BaliKerja does not fully guarantee the legitimacy of every Employer or the success of any job search. Job Seekers should stay alert: a genuine employer will never ask you to pay to apply. Report suspicious listings using the \"Report\" button.","To the extent permitted by applicable law, BaliKerja''s total liability for any claim is limited to the publication fees actually paid by the Employer in the last 12 months.","The Platform is provided \"as is\". BaliKerja does not guarantee uninterrupted service and may change, suspend, or discontinue features with or without notice."]},{"title":"9. Suspension & Termination","body":["BaliKerja may restrict, suspend, or terminate access for users who violate these terms, commit fraud, or endanger other users, without compensation."]},{"title":"10. Changes to These Terms","body":["BaliKerja may update these terms from time to time. The latest version is always available on this page, and continued use of the Platform constitutes acceptance of the latest version."]},{"title":"11. Governing Law & Contact","body":["These terms are governed by and construed under the laws of the Republic of Indonesia. Disputes are resolved amicably first; otherwise they fall under the jurisdiction of Indonesian courts.","Questions about these terms can be sent via the Contact page or the official contact details listed on the site."]}]',
   true),
  ('privacy', 'Kebijakan Privasi', 'Privacy Policy',
   '[{"title":"1. Data yang Kami Kumpulkan","body":["Dari pemberi kerja: nama perusahaan, deskripsi lowongan, rentang gaji, nama/email/telepon kontak, situs web/Instagram perusahaan, dan logo (opsional).","Dari pencari kerja: tidak ada data pribadi yang wajib â€” tanpa registrasi, tanpa akun. Lamaran dikirim langsung ke pemberi kerja (WhatsApp/email) dan tidak melewati server kami.","Data teknis terbatas: alamat IP (untuk pembatasan laju spam) dan laporan lowongan yang Anda kirim."]},{"title":"2. Pembayaran","body":["Pembayaran diproses oleh Midtrans (penyedia pembayaran pihak ketiga). Kami tidak pernah menyimpan nomor kartu atau kredensial pembayaran Anda â€” hanya status transaksi dan ID pesanan."]},{"title":"3. Penggunaan Data","body":["Data kontak pemberi kerja ditampilkan pada lowongan agar pencari kerja dapat melamar, dan digunakan admin untuk verifikasi lowongan.","Kami tidak menjual atau membagikan data pribadi kepada pihak ketiga untuk pemasaran."]},{"title":"4. Penyimpanan & Retensi","body":["Lowongan yang ditutup tetap terlihat di situs publik hingga 90 hari, kemudian diarsipkan. Data transaksi disimpan untuk keperluan pembukuan dan rekonsiliasi pembayaran.","Anda dapat meminta penghapusan data kontak perusahaan dengan menghubungi kami."]},{"title":"5. Keamanan","body":["Akses admin dilindungi autentikasi dan pembatasan peran. Koneksi terenkripsi (HTTPS). Tautan pengelolaan lowongan menggunakan token acak yang sulit ditebak."]},{"title":"6. Hak Anda & Kontak","body":["Anda dapat meminta akses, koreksi, atau penghapusan data pribadi Anda dengan menghubungi kami melalui halaman Kontak."]}]',
   '[{"title":"1. Data We Collect","body":["From employers: company name, job description, salary range, contact name/email/phone, company website/Instagram, and optional logo.","From job seekers: no personal data is required â€” no registration, no account. Applications go directly to the employer (WhatsApp/email) and never pass through our servers.","Limited technical data: IP address (for spam rate-limiting) and any job reports you submit."]},{"title":"2. Payments","body":["Payments are processed by Midtrans (a third-party payment provider). We never store your card numbers or payment credentials â€” only the transaction status and order ID."]},{"title":"3. How Data Is Used","body":["Employer contact details are shown on the listing so job seekers can apply, and are used by administrators to verify listings.","We do not sell or share personal data with third parties for marketing."]},{"title":"4. Storage & Retention","body":["Closed listings remain visible on the public site for 90 days, then are archived. Transaction data is retained for bookkeeping and payment reconciliation.","You may request deletion of company contact data by contacting us."]},{"title":"5. Security","body":["Admin access is protected by authentication and role restrictions. All connections are encrypted (HTTPS). Job management links use unguessable random tokens."]},{"title":"6. Your Rights & Contact","body":["You may request access to, correction of, or deletion of your personal data by contacting us via the Contact page."]}]',
   true),
  ('faq', 'Pertanyaan Umum', 'FAQ',
   '[{"title":"Apakah BaliKerja gratis?","body":["Ya, 100% gratis untuk pencari kerja â€” tanpa registrasi, tanpa akun. Anda langsung melamar ke pemberi kerja via WhatsApp atau email."]},{"title":"Berapa biaya pasang lowongan?","body":["Paket dimulai dari Rp5.000 dengan masa tayang 30 hari. Ada juga paket unggulan untuk visibilitas lebih. Lihat semua paket di halaman Pasang Lowongan."]},{"title":"Berapa lama lowongan tayang?","body":["Setelah disetujui admin, lowongan tayang sesuai durasi paket (umumnya 30 hari). Setelah masa tayang berakhir, lowongan ditandai \"Ditutup\" dan tetap dapat dilihat di halaman detailnya hingga 90 hari."]},{"title":"Apakah dana dikembalikan jika lowongan ditolak?","body":["Ya. Jika admin menolak lowongan Anda, pembayaran dikembalikan penuh secara otomatis ke metode pembayaran asli. Jika lowongan disetujui dan tayang, biaya tidak dapat dikembalikan."]},{"title":"Kapan lowongan saya ditayangkan?","body":["Admin meninjau setiap lowongan yang dibayar, umumnya dalam hitungan jam setelah pembayaran. Anda bisa memantau statusnya kapan pun lewat tautan pengelolaan yang Anda terima setelah memasang lowongan."]},{"title":"Bagaimana saya tahu lowongan ini asli?","body":["Semua lowongan ditinjau admin sebelum tayang, dan lowongan yang melanggar aturan ditolak. Tetap gunakan kehati-hatian: pemberi kerja sungguhan tidak akan meminta Anda membayar untuk melamar. Gunakan tombol \"Lapor\" jika menemukan lowongan mencurigakan."]},{"title":"Saya kehilangan tautan pengelolaan, bagaimana?","body":["Hubungi kami melalui halaman Kontak dengan menyertakan email dan nomor telepon yang Anda gunakan saat memasang lowongan, serta judul lowongannya."]}]',
   '[{"title":"Is BaliKerja free?","body":["Yes, 100% free for job seekers â€” no registration, no account. You apply directly to the employer via WhatsApp or email."]},{"title":"How much does it cost to post a job?","body":["Packages start from IDR 5,000 with a 30-day listing window. Featured packages are available for extra visibility. See all packages on the Post a Job page."]},{"title":"How long is a job listed?","body":["After admin approval, the listing runs for the package duration (usually 30 days). When the window ends, the listing is marked \"Closed\" and stays viewable on its detail page for 90 days."]},{"title":"Do I get a refund if my job is rejected?","body":["Yes. If an administrator rejects your listing, the payment is automatically refunded in full to the original payment method. Once approved and published, the fee is non-refundable."]},{"title":"When will my job go live?","body":["Admins review every paid listing, usually within hours of payment. You can track the status any time via the management link you received when posting."]},{"title":"How do I know a job is legitimate?","body":["Every listing is reviewed by an administrator before it goes live, and rule-breaking listings are rejected. Still, be careful: a real employer will never ask you to pay to apply. Use the \"Report\" button if a listing looks suspicious."]},{"title":"I lost my management link â€” what now?","body":["Contact us via the Contact page with the email and phone number you used when posting, plus the job title."]}]',
   true)
on conflict (slug) do nothing;

/* ========================== migrations/016_announcement_colors.sql ========================== */
-- 016: Announcement marquee custom colors â€” admin can override the ticker's
-- background and text color per announcement (blank = use the style preset).

alter table public.announcement_banners add column if not exists bg_color   text;
alter table public.announcement_banners add column if not exists text_color text;

/* ========================== migrations/017_banners_public_read.sql ========================== */
-- 017: Public read policy for the promotional `banners` table (Â§33).
--
-- The live project has `banners` RLS ENABLED but was missing the
-- "public read active banners" policy, so the anon client silently got
-- zero rows and home_top/home_middle/home_bottom/jobs_sidebar banners
-- never rendered even when status = 'ACTIVE' (user-tested on staging).
-- The admin CRUD is unaffected (service role bypasses RLS).
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.

drop policy if exists "public read active banners" on public.banners;
create policy "public read active banners" on public.banners
  for select using (status = 'ACTIVE');

/* ========================== migrations/022_job_posters.sql ========================== */
-- ===========================================================================
-- 022 â€” Optional job poster image (employer-uploaded flyer/poster)
-- ===========================================================================
-- Employers may attach ONE poster image to a job posting (max 5 MB,
-- JPG/PNG/WebP). It is optional: a job without a poster behaves exactly as
-- before. The image is shown on /jobs/[slug] and opens in a lightbox when
-- tapped.
--
-- The object is stored in the PUBLIC `posters` bucket because the job detail
-- page renders it from its URL. Uploads go through POST /api/upload with the
-- service role, which validates MIME type, magic bytes and size, so no
-- anon/authenticated insert policy is granted here.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ===========================================================================

alter table public.jobs add column if not exists poster_url text;

insert into storage.buckets (id, name, public)
values ('posters', 'posters', true)
on conflict (id) do nothing;

-- Public read (needed to render the poster on the public job page).
drop policy if exists "public read job posters" on storage.objects;
create policy "public read job posters" on storage.objects
  for select using (bucket_id = 'posters');

/* ========================== migrations/023_events.sql ========================== */
-- ===========================================================================
-- 023 â€” Community Events (Job fairs, workshops, seminars, networking)
-- ===========================================================================
-- Events are curated by admin (free user submissions via WhatsApp/email).
-- Displayed on /events (editorial/news format), /events/[slug] (article),
-- and on the home page (hidden when 0 upcoming events exist).
--
-- Poster images use the existing public `posters` storage bucket.
-- ===========================================================================

create table if not exists public.events (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null,
  slug                text not null unique,
  organizer           text not null,
  category            text not null default 'Umum',
  event_date          date not null,
  start_time          text not null default '',
  end_time            text not null default '',
  location            text not null,
  location_address    text not null default '',
  poster_url          text,
  registration_url    text,
  registration_info   text not null default '',
  price_type          text not null default 'free',  -- 'free' | 'paid'
  price_amount        numeric not null default 0,
  summary             text not null default '',
  content             text not null default '',
  status              text not null default 'PUBLISHED', -- 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  featured            boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

alter table public.events enable row level security;

create index if not exists idx_events_status_date on public.events(status, event_date);
create unique index if not exists idx_events_slug on public.events(slug);

-- Public read: only published events are exposed on public pages.
drop policy if exists "public read published events" on public.events;
create policy "public read published events" on public.events
  for select using (status = 'PUBLISHED');

/* ========================== migrations/024_event_maps_url.sql ========================== */
-- ===========================================================================
-- 024 â€” Events: optional Google Maps link
-- ===========================================================================
-- The public event page used to ALWAYS render a "Buka di Google Maps" button
-- pointing at an auto-generated maps search for the location text â€” nonsense
-- for online events ("Online via Zoom" â†’ a Maps search for that phrase).
-- Now the button only renders when the admin explicitly sets a maps URL:
-- NULL/empty = no button.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ===========================================================================

alter table public.events
  add column if not exists maps_url text;

/* ========================== migrations/025_job_extra_titles.sql ========================== */
-- ===========================================================================
-- 025 â€” Multiple role titles per job posting (`jobs.extra_titles`)
-- ===========================================================================
-- A posting keeps ONE primary title (`jobs.title` â€” the headline used for the
-- slug, the canonical link and metadata) and may additionally advertise up to
-- 5 other roles for the SAME posting (same description, requirements, apply
-- methods, package). All titles are equal for seekers: the public card and the
-- job detail page render them together, and search matches any of them.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ===========================================================================

alter table public.jobs
  add column if not exists extra_titles text[] not null default '{}';

-- Cap: the generated vector below only concatenates slots 1..5, mirroring
-- MAX_EXTRA_TITLES = 5 (web/lib/job-titles.ts). Enforced at the DB layer too
-- so a title beyond slot 5 could never be silently unindexed.
-- (Idempotent: skips if the constraint already exists â€” fresh installs get it
-- inline from schema.sql's CREATE TABLE.)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.jobs'::regclass
      and conname = 'jobs_extra_titles_max'
  ) then
    alter table public.jobs
      add constraint jobs_extra_titles_max
      check (coalesce(array_length(extra_titles, 1), 0) <= 5);
  end if;
end $$;

-- `array_to_string(extra_titles,' ')` is catalogued STABLE (pg_proc.provolatile
-- = 's'), so it may NOT appear inside a GENERATED column expression â€”
-- PostgreSQL rejects it with 42P17 "generation expression is not immutable".
-- Array element access with constant subscripts (`extra_titles[1]`) and `||`
-- ARE immutable, so the five slots are concatenated explicitly instead. The
-- jobs_extra_titles_max check above guarantees there are never more than five
-- titles (= MAX_EXTRA_TITLES), so no title is left unindexed.

-- Search (Â§72) must also match an additional role, so the generated vector is
-- rebuilt with `extra_titles` folded in. Dropping the column also drops its
-- GIN index, which is recreated right after.
alter table public.jobs drop column if exists search_vector;
alter table public.jobs
  add column search_vector tsvector generated always as (
    to_tsvector(
      'simple',
      coalesce(title, '') || ' ' ||
      coalesce(extra_titles[1], '') || ' ' ||
      coalesce(extra_titles[2], '') || ' ' ||
      coalesce(extra_titles[3], '') || ' ' ||
      coalesce(extra_titles[4], '') || ' ' ||
      coalesce(extra_titles[5], '') || ' ' ||
      coalesce(description, '') || ' ' ||
      coalesce(company_name, '')
    )
  ) stored;

create index if not exists idx_jobs_search on public.jobs using gin(search_vector);

/* ========================== migrations/026_job_multiple_categories.sql ========================== */
-- ============================================================================
-- 026: Multiple categories per job. `category_id` remains the primary/legacy
-- category; `category_slugs` stores the complete selected set.
-- ============================================================================
alter table public.jobs
  add column if not exists category_slugs text[] not null default '{}';

update public.jobs
set category_slugs = array(
  select jc.slug
  from public.job_categories as jc
  where jc.id = jobs.category_id
)
where coalesce(array_length(category_slugs, 1), 0) = 0;

do $$ begin
  alter table public.jobs
    add constraint jobs_category_slugs_max check (coalesce(array_length(category_slugs, 1), 0) <= 20);
exception when duplicate_object then null; end $$;

create index if not exists idx_jobs_category_slugs on public.jobs using gin (category_slugs);

/* ========================== migrations/027_location_areas_enrichment.sql ========================== */
-- ===========================================================================
-- 027 â€” Enrich the Bali location taxonomy (spec Â§19)
-- ===========================================================================
-- The nine regencies shipped with a very thin sub-area list (Badung had 10,
-- Tabanan only 2), so employers posting for e.g. Benoa, Bukit, Kedewatan or
-- Nusa Ceningan had no matching option in the cascading select and the job
-- could only be tagged at regency level.
--
-- This migration is a MERGE, not a replace: every existing area is kept and the
-- new ones appended. Two reasons:
--   1. `job_validation.ts` rejects a submission whose `area` is not in the
--      regency's `areas` (AREA_INVALID) â€” dropping an area would orphan live
--      job rows and block re-submission from the manage dashboard.
--   2. Admins edit these lists by hand at /admin/locations; their additions
--      are data, not seed, and must survive a migration run.
--
-- Idempotent: re-running only appends areas that are still missing.
-- ===========================================================================

-- Append the missing areas to each regency, preserving the original order and
-- the order of any areas an admin added later.
with seed (slug, areas) as (
  values
    ('badung',      array['Canggu','Seminyak','Kuta','Kuta Utara','Legian','Jimbaran','Nusa Dua','Uluwatu','Kerobokan','Berawa','Pecatu','Benoa','Bukit','Umalas','Dalem','Tumbak Bayuh','Mengwi']),
    ('denpasar',    array['Sanur','Renon','Kuta','Sumerta','Denpasar Barat','Denpasar Timur','Denpasar Selatan','Denpasar Utara','Pemecut','Ketewel']),
    ('gianyar',     array['Ubud','Sukawati','Tegallalang','Payangan','Tampaksiring','Tenganan','Batuan','Blahbatuh','Kedewatan']),
    ('tabanan',     array['Tanah Lot','Soka','Jatiluwih','Sayan','Selat','Perancak']),
    ('buleleng',    array['Singaraja','Lovina','Seririt','Pemuteran','Tejakula','Sawan','Gitgit']),
    ('bangli',      array['Kintamani','Bedugul','Bangli','Sukawana']),
    ('jembrana',    array['Negara','Medewi','Loloat','Pengambengan','Gilimanuk','Banyuwedang']),
    ('karangasem',  array['Amed','Candidasa','Padangbai','Mangkun','Tulamben','Seraya']),
    ('klungkung',   array['Nusa Penida','Nusa Lembongan','Nusa Ceningan','Klungkung','Kusamba','Gelgel','Tangkas'])
)
update public.job_locations as l
set areas = merged.areas
from (
  select
    l2.slug,
    -- existing areas first (in order), then any seed area not already present
    coalesce(
      (
        select array_agg(a order by first_seen)
        from (
          select
            a,
            min(ord) as first_seen
          from (
            select unnest(l2.areas) as a, generate_series(1, coalesce(array_length(l2.areas, 1), 0)) as ord
            union all
            select unnest(s2.areas) as a, generate_series(1, coalesce(array_length(s2.areas, 1), 0)) + 10000 as ord
          ) all_areas
          group by a
        ) deduped
      ),
      '{}'
    ) as areas
  from public.job_locations l2
  join seed s2 on s2.slug = l2.slug
) as merged
where l.slug = merged.slug
  and l.areas is distinct from merged.areas;

/* ========================== migrations/028_event_end_date.sql ========================== */
-- ===========================================================================
-- 028 â€” Events: optional end date (multi-day events)
-- ===========================================================================
-- `events.event_date` is a single `date`, so a three-day job fair could only be
-- described in the free-text `content`. `end_date` adds the second bound:
--
--   end_date IS NULL  -> single-day event (exactly the old behaviour)
--   end_date = event_date -> also single-day, explicitly stated by the admin
--   end_date > event_date -> runs over several days
--
-- NULL rather than a default so the millions of single-day rows keep working
-- untouched and the UI has an unambiguous "no end date" state to render.
--
-- A check constraint enforces the invariant the form also validates: an end
-- date can never precede the start date.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ===========================================================================

alter table public.events
  add column if not exists end_date date;

-- Drop and recreate so the constraint is added exactly once even when the
-- migration is re-run (Postgres has no "add constraint if not exists").
alter table public.events
  drop constraint if exists events_end_date_after_start;

alter table public.events
  add constraint events_end_date_after_start
  check (end_date is null or end_date >= event_date);

-- The "is this event still running / already past" badge compares against
-- COALESCE(end_date, event_date); without an index this stays a seq scan on
-- the (small) events table, but the index keeps it cheap if the table grows.
create index if not exists idx_events_status_end_date on public.events(status, end_date);

/* ========================== migrations/029_categories_enrichment.sql ========================== */
-- ===========================================================================
-- 029 â€” Job categories: bilingual names, 12 new Bali categories, drop
--        `internship` + `remote`
-- ===========================================================================
-- Three changes:
--
-- 1. BILINGUAL NAMES. `job_categories.name_en` existed in the schema and in the
--    admin CRUD form but was EMPTY for all 22 rows and never selected by any
--    public query, so English visitors saw Indonesian category names. Meanwhile
--    `name` held ENGLISH text ("Restaurant & F&B", "Human Resources") â€” the two
--    fields were effectively swapped relative to their intent. This sets `name`
--    to Indonesian and populates `name_en` with the English label.
--
--    Every write is `coalesce(nullif(name_en, ''), ...)` so re-running NEVER
--    overwrites an admin's manual edit made at /admin/categories.
--
-- 2. TWELVE NEW CATEGORIES for Bali-specific gaps that were previously forced
--    into hospitality or had no home at all: villa/property maintenance,
--    housekeeping, spa & wellness, tax, legal, procurement, social media
--    content, translation, teaching, beauty, fitness/yoga and agriculture.
--
-- 3. DROP `internship` AND `remote`. Both had 0 jobs and were not categories at
--    all but duplicates of axes that already exist:
--      - "Internship" is already a job_type (job_types, sort_order 5)
--      - remote work is already the `work_mode` column
--        (check constraint: onsite | hybrid | remote)
--    The DO block below ABORTS if either ever gains job references, so this
--    cannot silently orphan a posting. `jobs.category_id` also has an FK to
--    job_categories(id), which blocks the delete independently.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Guard: refuse to delete a category that is actually in use.
-- ---------------------------------------------------------------------------
do $$
declare
  v_bad text;
begin
  select string_agg(c.slug, ', ')
    into v_bad
  from public.job_categories c
  where c.slug in ('internship', 'remote')
    and (
      exists (select 1 from public.jobs j where j.category_id = c.id)
      or exists (
        select 1 from public.jobs j
        where c.slug = any (coalesce(j.category_slugs, '{}'))
      )
    );

  if v_bad is not null then
    raise exception
      'Cannot drop category (%) â€” jobs still reference it. Re-tag those jobs first.',
      v_bad;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Drop the two duplicate axes.
-- ---------------------------------------------------------------------------
delete from public.job_categories where slug in ('internship', 'remote');

-- ---------------------------------------------------------------------------
-- 1. Bilingual names for the 20 surviving original categories.
-- ---------------------------------------------------------------------------
update public.job_categories set name = v.name_id, name_en = v.name_en
from (values
  ('hospitality-tourism','Perhotelan & Pariwisata','Hospitality & Tourism'),
  ('hotel-villa','Hotel & Vila','Hotel & Villa'),
  ('restaurant-fnb','Restoran & F&B','Restaurant & F&B'),
  ('retail','Ritel','Retail'),
  ('sales','Penjualan','Sales'),
  ('marketing','Pemasaran','Marketing'),
  ('administration','Administrasi','Administration'),
  ('finance-accounting','Keuangan & Akuntansi','Finance & Accounting'),
  ('human-resources','Sumber Daya Manusia','Human Resources'),
  ('it-technology','TI & Teknologi','IT & Technology'),
  ('design-creative','Desain & Kreatif','Design & Creative'),
  ('education','Pendidikan','Education'),
  ('healthcare','Kesehatan','Healthcare'),
  ('engineering','Teknik & Rekayasa','Engineering'),
  ('construction','Konstruksi','Construction'),
  ('logistics','Logistik','Logistics'),
  ('customer-service','Layanan Pelanggan','Customer Service'),
  ('security','Keamanan','Security'),
  ('driver','Pengiriman & Supir','Driving'),
  ('freelance','Lepas Bebas','Freelance')
) as v(slug, name_id, name_en)
where job_categories.slug = v.slug
  -- Only overwrite `name` while it still holds the OLD English seed value.
  -- Once an admin has customised the Indonesian name, leave it alone.
  and job_categories.name = any (array[
    'Hospitality & Tourism','Hotel & Villa','Restaurant & F&B','Retail','Sales',
    'Marketing','Administration','Finance & Accounting','Human Resources',
    'IT & Technology','Design & Creative','Education','Healthcare','Engineering',
    'Construction','Logistics','Customer Service','Security','Driver','Freelance'
  ]);

update public.job_categories set name_en = v.name_en
from (values
  ('hospitality-tourism','Hospitality & Tourism'),
  ('hotel-villa','Hotel & Villa'),
  ('restaurant-fnb','Restaurant & F&B'),
  ('retail','Retail'),
  ('sales','Sales'),
  ('marketing','Marketing'),
  ('administration','Administration'),
  ('finance-accounting','Finance & Accounting'),
  ('human-resources','Human Resources'),
  ('it-technology','IT & Technology'),
  ('design-creative','Design & Creative'),
  ('education','Education'),
  ('healthcare','Healthcare'),
  ('engineering','Engineering'),
  ('construction','Construction'),
  ('logistics','Logistics'),
  ('customer-service','Customer Service'),
  ('security','Security'),
  ('driver','Driving'),
  ('freelance','Freelance')
) as v(slug, name_en)
where job_categories.slug = v.slug
  and coalesce(nullif(job_categories.name_en, ''), '') = '';

-- ---------------------------------------------------------------------------
-- 2. Twelve new categories (sort_order 21-32).
-- ---------------------------------------------------------------------------
insert into public.job_categories (slug, name, name_en, icon, sort_order) values
  ('property-maintenance','Properti & Pemeliharaan','Property & Maintenance','Home',21),
  ('housekeeping','Housekeeping','Housekeeping','Sparkles',22),
  ('spa-wellness','Spa & Wellness','Spa & Wellness','Flower2',23),
  ('accounting-tax','Akuntansi & Perpajakan','Accounting & Tax','Receipt',24),
  ('legal-compliance','Hukum & Kepatuhan','Legal & Compliance','Scale',25),
  ('procurement','Pengadaan','Procurement','ShoppingCart',26),
  ('content-social-media','Konten & Media Sosial','Content & Social Media','Camera',27),
  ('translation','Penerjemahan','Translation','Languages',28),
  ('teaching','Mengajar','Teaching','BookOpen',29),
  ('beauty-wellness','Kecantikan','Beauty','Scissors',30),
  ('fitness-yoga','Fitness & Yoga','Fitness & Yoga','Dumbbell',31),
  ('agriculture','Pertanian','Agriculture','Sprout',32)
on conflict (slug) do nothing;

-- Fill name_en for any of the 12 that already existed without one.
update public.job_categories set name_en = v.name_en
from (values
  ('property-maintenance','Property & Maintenance'),
  ('housekeeping','Housekeeping'),
  ('spa-wellness','Spa & Wellness'),
  ('accounting-tax','Accounting & Tax'),
  ('legal-compliance','Legal & Compliance'),
  ('procurement','Procurement'),
  ('content-social-media','Content & Social Media'),
  ('translation','Translation'),
  ('teaching','Teaching'),
  ('beauty-wellness','Beauty'),
  ('fitness-yoga','Fitness & Yoga'),
  ('agriculture','Agriculture')
) as v(slug, name_en)
where job_categories.slug = v.slug
  and coalesce(nullif(job_categories.name_en, ''), '') = '';

/* ========================== migrations/030_package_duration_90.sql ========================== */
-- ===========================================================================
-- 030 - Job packages run 90 days (was 30)
-- ===========================================================================
-- Every package had duration_days = 30, so a listing left the public site
-- after 30 days. Employers now get 90 days in the listings for every tier.
-- This affects the FIRST phase only: a job still becomes EXPIRED at
-- publication_end, and archiveOldClosedJobs() still keeps its closed detail
-- page for job_archive_after_days (default 90) before REMOVED. No change to
-- the expiry/archive logic was needed - only the window it aims at.
--
-- TWO PARTS, and the second is not optional:
--
-- 1. Packages 30 -> 90. This value is read at APPROVAL time by
--    moderationDates(), so it only affects jobs published from now on.
--
-- 2. Grandfather the jobs that are already live. publication_end was frozen
--    at publication_start + 30 days when each was approved, so changing the
--    package alone would leave all of them expiring on their original 30-day
--    date. They are re-based to publication_start + 90 days instead, i.e.
--    grandfathered rather than given a fresh 90 days from today.
--
--    Only PUBLISHED rows are re-based: EXPIRED / REMOVED rows carry real
--    history (and the archive schedule already ran against their dates), so
--    rewriting them would corrupt that record. Verified before writing this
--    that there were 0 EXPIRED and 0 overdue PUBLISHED rows, so nothing is
--    resurrected by the re-base.
--
-- Idempotent: the package update is conditional, and the re-base only touches
-- rows still on the original 30-day window, so a re-run is a no-op.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. Packages: 30 -> 90 days, plus the matching marketing copy.
--    features is a text[] edited per-package at /admin/packages; only the
--    entry that literally says "30 days live" is rewritten, so an admin's own
--    wording is never overwritten.
-- ---------------------------------------------------------------------------
update public.job_packages
set duration_days = 90,
    features = (
      select coalesce(array_agg(r.rewritten order by r.ord), '{}')
      from (
        select case when f = '30 days live' then '90 days live' else f end as rewritten,
               ord
        from unnest(features) with ordinality as t(f, ord)
      ) r
    ),
    updated_at = now()
where duration_days = 30;

-- ---------------------------------------------------------------------------
-- 2. Grandfather live jobs onto the 90-day window.
--
-- The guard publication_end <= publication_start + interval '31 days' is what
-- makes this safe to re-run AND what makes it a genuine grandfather rather than
-- a second extension: a row an admin has already extended past 31 days is left
-- exactly as it is.
-- ---------------------------------------------------------------------------
update public.jobs
set publication_end = publication_start + interval '90 days',
    updated_at = now()
where status = 'PUBLISHED'
  and publication_start is not null
  and publication_end is not null
  and publication_end <= publication_start + interval '31 days';

/* ========================== migrations/031_faq_duration_copy.sql ========================== */
-- ===========================================================================
-- 031 - Correct the listing duration in the published FAQ
-- ===========================================================================
-- Migration 030 moved every package from 30 to 90 days, which left three places
-- still promising employers 30:
--
--   1. The Midtrans payment description (midtrans_description_paragraph.txt,
--      updated in the repo) - the text Midtrans shows a buyer at checkout.
--   2. The built-in fallback FAQ (components/legal/legal-view.tsx, updated in
--      the repo) - only rendered when the cms_pages row is missing.
--   3. The LIVE cms_pages row for the faq page, which is what /faq actually
--      renders. This one cannot be fixed by editing a seed: the legal seed uses
--      on-conflict-do-nothing precisely so admin-edited content is never
--      overwritten, so re-seeding would have left the stale 30-day copy live.
--      Hence this targeted update of just the duration sentences.
--
-- IMPLEMENTATION NOTE - a previous version of this file assigned body_id twice
-- and body_en twice in one UPDATE ... SET, which PostgreSQL rejects outright:
--     ERROR: 42601: multiple assignments to same column "body_id"
-- A single UPDATE can only mention a column once, so the two replacements per
-- column are chained instead: the outer replace() wraps an inner replace() over
-- the same column, producing one assignment each.
--
-- Only those exact sentences are rewritten. If an admin edited the FAQ around
-- them, the surrounding text is preserved; if they replaced those exact
-- sentences with something else the row is left untouched (replace is a no-op).
--
-- Idempotent: after the first run the patterns no longer match, so a re-run is a
-- no-op (the where clause excludes the row entirely).
-- ===========================================================================

update public.cms_pages
set
  body_id = replace(
              replace(body_id,
                'Paket dimulai dari Rp5.000 dengan masa tayang 30 hari.',
                'Paket dimulai dari Rp5.000 dengan masa tayang 90 hari.'),
              'lowongan tayang sesuai durasi paket (umumnya 30 hari).',
              'lowongan tayang sesuai durasi paket (umumnya 90 hari).'
            ),
  body_en = replace(
              replace(body_en,
                'Packages are available at a cheap price with a 30-day listing window.',
                'Packages are available at a cheap price with a 90-day listing window.'),
              'the listing runs for the package duration (usually 30 days).',
              'the listing runs for the package duration (usually 90 days).'
            ),
  updated_at = now()
where slug = 'faq'
  and (body_id like '%tayang 30 hari%'
       or body_en like '%30-day listing window%'
       or body_id like '%umumnya 30 hari%'
       or body_en like '%usually 30 days%');

/* ========================== migrations/032_faq_duration_copy_en.sql ========================== */
-- ===========================================================================
-- 031b - Fix the remaining English FAQ sentence missed by 031
-- ===========================================================================
-- 031 chained two replacements per column and ran cleanly, but one English
-- pattern never matched, so one stale "30-day" sentence survived in body_en.
--
-- Root cause: the live English FAQ does not use the wording 031 searched for.
-- 031 looked for:
--     'Packages are available at a cheap price with a 30-day listing window.'
-- but the live row actually says:
--     'Packages start from IDR 5,000 with a 30-day listing window.'
-- That sentence comes from an admin translation (it names the exact price in
-- IDR, unlike the Indonesian original which says "Rp5.000"), so the fallback
-- copy in components/legal/legal-view.tsx is not a faithful source for it.
--
-- This statement targets that exact sentence only. The Indonesian side and the
-- second English sentence ("usually 30 days") were already fixed by 031 and
-- are deliberately NOT touched here.
--
-- Idempotent: after the first run the pattern no longer matches.
-- ===========================================================================

update public.cms_pages
set body_en = replace(
              body_en,
              'Packages start from IDR 5,000 with a 30-day listing window.',
              'Packages start from IDR 5,000 with a 90-day listing window.'
            ),
    updated_at = now()
where slug = 'faq'
  and body_en like '%Packages start from IDR 5,000 with a 30-day listing window.%';

/* ========================== migrations/033_next_cache_supabase.sql ========================== */
-- ===========================================================================
-- 033 - Next.js cache moved off Workers KV into Supabase
-- ===========================================================================
-- The OpenNext Cloudflare Worker used Workers KV for two caches:
--   * NEXT_INC_CACHE_KV â€” ISR/data-cache entries (kvIncrementalCache override)
--   * NEXT_TAG_CACHE_KV â€” revalidatePath tag timestamps (kvNextTagCache override)
-- KV free tier allows only 1,000 writes/day and the incremental cache alone
-- was doing ~1,720 (plus ~140 tag writes), so every frequent write now goes
-- here instead. Custom OpenNext overrides in web/lib/cache/ read+write these
-- tables with the service-role key; the KV namespace bindings are gone from
-- wrangler.jsonc.
--
-- next_cache_entries.value holds the exact JSON payload the KV override
-- stored: { "value": <page snapshot / fetch-cache entry>, "lastModified": ms }.
-- next_cache_tags mirrors the adapter's tag format: revalidated_at = stale,
-- expire nullable, keyed by "<buildId>/<tag>". Cache keys embed the OpenNext
-- build id, so rows from old deploys go stale; the daily cron maintenance
-- endpoint purges rows not updated in 7 days (web/lib/cache/purge.ts).
--
-- Both tables are service-role only: RLS enabled with no policies, so the
-- anon/authenticated roles can never read or write them.
--
-- Idempotent: safe to re-run.
-- ===========================================================================

create table if not exists public.next_cache_entries (
  cache_key   text primary key,
  build_id    text not null,
  cache_type  text not null,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

create index if not exists next_cache_entries_build_id_idx
  on public.next_cache_entries (build_id);

create index if not exists next_cache_entries_updated_at_idx
  on public.next_cache_entries (updated_at);

create table if not exists public.next_cache_tags (
  cache_key      text primary key,
  tag            text not null,
  revalidated_at timestamptz not null,
  stale          timestamptz,
  expire         timestamptz,
  updated_at     timestamptz not null default now()
);

create index if not exists next_cache_tags_tag_idx
  on public.next_cache_tags (tag);

create index if not exists next_cache_tags_updated_at_idx
  on public.next_cache_tags (updated_at);

alter table public.next_cache_entries enable row level security;
alter table public.next_cache_tags enable row level security;

/* ========================== migrations/034_job_skills_search.sql ========================== */
-- ============================================================================
-- 034 â€” Skills become searchable (Â§72).
--
-- The `search_vector` generated column (migration 025) indexed the title, the
-- additional role titles, the description and the company name â€” but NOT
-- `jobs.skills`. Spec Â§72 requires full-text search over "Title, Company,
-- Description, Skills", so a posting whose only match was a skill (e.g.
-- "Housekeeping", "Pelayanan Tamu") could never be found by a keyword search.
-- Measured against the live database: 88 skill mentions across published
-- postings were unreachable by the search box.
--
-- WHY A HELPER FUNCTION
-- ---------------------
-- `skills` is a `text[]`, and folding it into the vector needs
-- `array_to_string(skills, ' ')`. `array_to_string` is catalogued STABLE, and
-- a generated column only accepts IMMUTABLE expressions (PostgreSQL rejects
-- it with 42P17 "generation expression is not immutable") â€” the exact problem
-- migration 025 worked around by concatenating `extra_titles[1]..[5]` slot by
-- slot.
--
-- Slots are not an option here: `skills` has no fixed upper bound (the
-- spreadsheet import writes whatever the file contains), so a slot list would
-- silently drop skills past the last slot. Instead the array is folded with
-- an IMMUTABLE wrapper around `array_to_string`.
--
-- The wrapper is safe: `array_to_string` is a pure function of its argument,
-- and the argument is a column of the very row the generated column belongs
-- to. A generated column is recomputed from scratch whenever its row is
-- rewritten, so the stored value can never go stale. The IMMUTABLE marking
-- only tells PostgreSQL "the result depends on nothing but the arguments",
-- which is true here.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ============================================================================

create or replace function public.immutable_text_array_to_string(arr text[])
returns text
language sql
immutable
parallel safe
as $$
  select coalesce(array_to_string(arr, ' '), '');
$$;

-- Dropping the column also drops its GIN index, which is recreated below.
alter table public.jobs drop column if exists search_vector;

alter table public.jobs
  add column search_vector tsvector generated always as (
    to_tsvector(
      'simple',
      coalesce(title,'') || ' ' ||
      coalesce(extra_titles[1],'') || ' ' ||
      coalesce(extra_titles[2],'') || ' ' ||
      coalesce(extra_titles[3],'') || ' ' ||
      coalesce(extra_titles[4],'') || ' ' ||
      coalesce(extra_titles[5],'') || ' ' ||
      coalesce(description,'') || ' ' ||
      coalesce(company_name,'') || ' ' ||
      public.immutable_text_array_to_string(skills)
    )
  ) stored;

create index if not exists idx_jobs_search on public.jobs using gin(search_vector);

/* ========================== migrations/035_search_jobs_rpc.sql ========================== */
-- ============================================================================
-- 035 â€” One search RPC: filter, rank and paginate published jobs in SQL.
--
-- WHY
-- ---
-- `/jobs?q=â€¦` used to fetch up to 100 rows and let the browser filter, sort
-- and paginate them. That put the whole result set in the Worker's memory and
-- CPU budget on every request (measured 57â€“1054 ms CPU per invocation) and
-- made the page's "N jobs found" count wrong whenever a filter was applied.
--
-- This migration adds `public.search_jobs(...)`, which does the filtering,
-- the ranking and the pagination inside PostgreSQL, so the Worker only ever
-- receives the 24 rows it is about to render.
--
-- The function is SECURITY INVOKER (the default): it runs with the caller's
-- rights, so the existing row-level security policies still apply and a
-- `DRAFT` or expired job can never be returned. The visibility rule is
-- therefore written ONCE, in the RLS policy, and not duplicated here.
--
-- SEARCH SEMANTICS
-- ----------------
-- * One text-search configuration, `simple`, used for BOTH the stored vector
--   and the query. The stored `search_vector` column is built with
--   `to_tsvector('simple', â€¦)` (migrations 025/034), so the query MUST use
--   the same configuration: PostgREST's default is `english`, which stems
--   ("bartender" -> "bartend") and therefore never matches the unstemmed
--   `simple` lexemes. Mixing the two silently returns zero rows.
-- * Comma-separated keywords are OR-ed ("chef,barista" matches either).
--   A plain word is AND-ed with the rest of the query, which is the
--   PostgreSQL convention and what `websearch_to_tsquery` does.
-- * Ranking is `ts_rank_cd` over the stored vector, so a job whose TITLE
--   matches outranks one that only matches in its description.
--
-- The vector is the plain `search_vector` column, not a second weighted
-- column: a second tsvector would double the GIN index and the write cost
-- for every job insert, and the ranking difference is not worth that at
-- this scale. Weighting would need the vector rebuilt (a full table
-- rewrite), so it is deliberately left out of this migration.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- The search function.
--
-- Parameters mirror the filter state of the /jobs page:
--   p_keyword    the raw search box value (may be empty)
--   p_location   a location slug (the regency), or NULL for all
--   p_area       an area within that location, or NULL for all
--   p_category   a category slug, or NULL for all
--   p_type       a job type name, or NULL for all
--   p_work_mode  'onsite' | 'hybrid' | 'remote', or NULL for all
--   p_experience an experience level, or NULL for all
--   p_education  an education level, or NULL for all
--   p_featured   true to keep only featured/premium placements
--   p_sort       'recommended' | 'newest' | 'salary_high' | 'salary_low'
--   p_limit      rows to return (clamped to 1..100)
--   p_offset     rows to skip (clamped to >= 0)
--
-- The return value carries the total number of matches alongside the page,
-- so the page can render "N jobs found" and the pager without a second
-- query. The count is taken with `count(*) over ()`, which is computed over
-- the whole result set in the same scan.
-- ---------------------------------------------------------------------------
-- ---------------------------------------------------------------------------
-- Normalises one multi-select filter into a text[].
--
-- The filter panel sends an array; an EMPTY selection means "no filter", not
-- "match nothing". Dropping NULL and empty entries, and returning NULL for
-- an empty result, lets the query test the filter with one `is null` check.
-- ---------------------------------------------------------------------------
create or replace function public.search_filter_array(p_values text[])
returns text[]
language sql
immutable
parallel safe
as $$
  select nullif(
    (select array_agg(v)
       from unnest(coalesce(p_values, '{}'::text[])) as v
      where v is not null and btrim(v) <> ''),
    '{}'::text[]
  );
$$;

-- ---------------------------------------------------------------------------
-- The search function.
--
-- Parameters mirror the filter state of the /jobs page. The multi-select
-- filters take arrays, because the filter panel lets a visitor pick several
-- locations, categories, types, â€¦ at once.
--
--   p_keyword    the raw search box value (may be empty)
--   p_locations  location slugs (the regency), or NULL for all
--   p_areas      area names, or NULL for all
--   p_categories category slugs, or NULL for all
--   p_types      job type names, or NULL for all
--   p_work_modes 'onsite' | 'hybrid' | 'remote', or NULL for all
--   p_experience experience levels, or NULL for all
--   p_education  education levels, or NULL for all
--   p_featured   true to keep only featured/premium placements
--   p_sort       'recommended' | 'newest' | 'salary_high' | 'salary_low'
--   p_limit      rows to return (clamped to 1..100)
--   p_offset     rows to skip (clamped to >= 0)
--
-- The return value carries the total number of matches alongside the page,
-- so the page can render "N jobs found" and the pager without a second
-- query. The count is taken with `count(*) over ()`, which is computed over
-- the whole result set in the same scan.
-- ---------------------------------------------------------------------------
create or replace function public.search_jobs(
  p_keyword    text default null,
  p_locations  text[] default null,
  p_areas      text[] default null,
  p_categories text[] default null,
  p_types      text[] default null,
  p_work_modes text[] default null,
  p_experience text[] default null,
  p_education  text[] default null,
  p_featured   boolean default false,
  p_sort       text default 'recommended',
  p_limit      int default 24,
  p_offset     int default 0
)
returns table (
  id                uuid,
  slug              text,
  title             text,
  extra_titles      text[],
  company_name      text,
  company_logo_url  text,
  salary_min        integer,
  salary_max        integer,
  salary_visible    boolean,
  experience        text,
  education         text,
  positions         integer,
  work_mode         text,
  deadline          date,
  area              text,
  apply_whatsapp    text,
  apply_web         boolean,
  publication_start timestamptz,
  created_at        timestamptz,
  category_slugs    text[],
  skills            text[],
  featured_end      timestamptz,
  package_tier      text,
  category_name     text,
  category_slug     text,
  type_name         text,
  location_name     text,
  total_count       bigint
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  -- Every filter is normalised once, here, so the query below reads plainly.
  v_keyword    text := nullif(btrim(coalesce(p_keyword, '')), '');
  v_locations  text[] := public.search_filter_array(p_locations);
  v_areas      text[] := public.search_filter_array(p_areas);
  v_categories text[] := public.search_filter_array(p_categories);
  v_types      text[] := public.search_filter_array(p_types);
  v_work_modes text[] := public.search_filter_array(p_work_modes);
  v_experience text[] := public.search_filter_array(p_experience);
  v_education  text[] := public.search_filter_array(p_education);
  v_sort       text := lower(coalesce(p_sort, 'recommended'));
  v_limit      int  := greatest(1, least(coalesce(p_limit, 24), 100));
  v_offset     int  := greatest(0, coalesce(p_offset, 0));
  v_tsq        tsquery;
begin
  -- The query. `simple` matches the stored vector (migrations 025/034).
  --
  -- `websearch_to_tsquery` never raises: it silently ignores anything it
  -- cannot parse, so a hostile or malformed keyword can never fail the
  -- query (the defect that used to render the 404 view). It also understands
  -- the `OR` operator and quoted phrases, which is what visitors expect.
  --
  -- Comma-separated keywords are OR-ed by rewriting the comma into the
  -- websearch `OR` operator, so "chef,barista" matches either keyword.
  -- The rewrite happens on the VALUE, never on a filter string, so it cannot
  -- break out of the filter grammar.
  if v_keyword is not null then
    v_tsq := websearch_to_tsquery('simple', replace(v_keyword, ',', ' OR '));
  end if;

  return query
  select
    j.id, j.slug, j.title, j.extra_titles, j.company_name, j.company_logo_url,
    j.salary_min, j.salary_max, j.salary_visible, j.experience, j.education,
    j.positions, j.work_mode, j.deadline, j.area, j.apply_whatsapp,
    j.apply_web, j.publication_start, j.created_at, j.category_slugs, j.skills,
    j.featured_end,
    pkg.tier   as package_tier,
    cat.name   as category_name,
    cat.slug   as category_slug,
    typ.name   as type_name,
    loc.name   as location_name,
    count(*) over () as total_count
  from public.jobs j
  left join public.job_packages  pkg on pkg.id = j.package_id
  left join public.job_categories cat on cat.id = j.category_id
  left join public.job_types      typ on typ.id = j.type_id
  left join public.job_locations  loc on loc.id = j.location_id
  where
    -- RLS (security invoker) already restricts this to published, unexpired
    -- jobs. The explicit status check below is a belt-and-braces guard so the
    -- function is still correct if it is ever called with a role that has
    -- broader rights.
    j.status = 'PUBLISHED'
    and (v_tsq is null or j.search_vector @@ v_tsq)
    -- Location: the regency itself, OR an area inside it (a job in "Ubud"
    -- is listed on the Gianyar page even when its regency row says
    -- something else). Both branches are needed.
    and (
      v_locations is null
      or loc.slug = any(v_locations)
      or (v_areas is not null and j.area = any(v_areas))
    )
    and (v_areas is null or j.area = any(v_areas))
    -- Category: the modern multi-category set, or the legacy single category.
    -- The legacy branch only matches rows written before migration 026, so
    -- dropping it would silently hide them.
    and (
      v_categories is null
      or j.category_slugs && v_categories
      or (
        coalesce(array_length(j.category_slugs, 1), 0) = 0
        and cat.slug = any(v_categories)
      )
    )
    and (v_types is null or typ.name = any(v_types))
    and (v_work_modes is null or j.work_mode = any(v_work_modes))
    and (v_experience is null or j.experience = any(v_experience))
    and (v_education is null or j.education = any(v_education))
    -- "Featured only" keeps the placements whose paid window is still open
    -- AND that were actually paid for: `featured_end` alone would promote a
    -- BASIC row, and the tier alone would resurrect an expired placement.
    and (
      not coalesce(p_featured, false)
      or (j.featured_end > now() and pkg.tier in ('premium', 'featured'))
    )
  order by
    -- "Recommended": paid placements first, then newest. The tier is the one
    -- DISPLAYED, which is the purchased tier only while its window is open
    -- (the same rule as effectiveTier() in the app), so an expired placement
    -- does not keep its pin.
    case when v_sort = 'recommended' then
      case
        when j.featured_end > now() and pkg.tier = 'premium' then 0
        when j.featured_end > now() and pkg.tier = 'featured' then 1
        else 2
      end
    end asc nulls last,
    -- Relevance first for the keyword search: a title match outranks a
    -- description match.
    case when v_sort = 'recommended' and v_tsq is not null
      then ts_rank_cd(j.search_vector, v_tsq) end desc nulls last,
    case when v_sort = 'newest' then j.publication_start end desc nulls last,
    case when v_sort = 'salary_high' then coalesce(j.salary_max, 0) end desc nulls last,
    case when v_sort = 'salary_low' then coalesce(j.salary_min, 2147483647) end asc nulls last,
    j.publication_start desc nulls last,
    j.created_at desc nulls last,
    j.id
  limit v_limit offset v_offset;
end;
$$;

/* ========================== migrations/036_job_extra_titles_10.sql ========================== */
-- ===========================================================================
-- 036 â€” Raise extra-titles cap from 5 to 10 (`jobs.extra_titles`)
-- ===========================================================================
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ===========================================================================

-- Update the existing cap (5) to 10. Recreate the named constraint so a title
-- beyond slot 10 can never exist unindexed.
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.jobs'::regclass
      and conname = 'jobs_extra_titles_max'
  ) then
    alter table public.jobs
      drop constraint jobs_extra_titles_max;
  end if;
  alter table public.jobs
    add constraint jobs_extra_titles_max
    check (coalesce(array_length(extra_titles, 1), 0) <= 10);
end $$;

-- Rebuild the generated search_vector to fold in slots 6..10 as well.
-- Constant-subscript element access + `||` are immutable (unlike array_to_string),
-- so this stays valid inside a GENERATED ALWAYS AS expression.
alter table public.jobs drop column if exists search_vector;
alter table public.jobs
  add column search_vector tsvector generated always as (
    to_tsvector(
      'simple',
      coalesce(title, '') || ' ' ||
      coalesce(extra_titles[1], '') || ' ' ||
      coalesce(extra_titles[2], '') || ' ' ||
      coalesce(extra_titles[3], '') || ' ' ||
      coalesce(extra_titles[4], '') || ' ' ||
      coalesce(extra_titles[5], '') || ' ' ||
      coalesce(extra_titles[6], '') || ' ' ||
      coalesce(extra_titles[7], '') || ' ' ||
      coalesce(extra_titles[8], '') || ' ' ||
      coalesce(extra_titles[9], '') || ' ' ||
      coalesce(extra_titles[10], '') || ' ' ||
      coalesce(description, '') || ' ' ||
      coalesce(company_name, '') || ' ' ||
      public.immutable_text_array_to_string(skills)
    )
  ) stored;

create index if not exists idx_jobs_search on public.jobs using gin(search_vector);

/* ========================== migrations/037_job_multi_type_location.sql ========================== */
-- ============================================================================
-- 037 â€” Multiple job types + multiple locations per posting
-- ============================================================================
-- A job keeps ONE primary type (`jobs.type_id` FK) and ONE primary location
-- (`jobs.location_id` FK + `jobs.area`) for backward compatibility with every
-- existing query/card. All additional selections live in the new array columns.
--
-- `type_ids` holds every selected job type id (max 4, per owner request).
-- `location_ids` holds every selected branch (regency + optional area) id.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ============================================================================

alter table public.jobs
  add column if not exists type_ids uuid[] not null default '{}';

do $$ begin
  alter table public.jobs
    add constraint jobs_type_ids_max check (coalesce(array_length(type_ids, 1), 0) <= 4);
exception when duplicate_object then null; end $$;

create index if not exists idx_jobs_type_ids on public.jobs using gin (type_ids);

-- Backfill: every existing job already has one type (type_id) â€” make it the
-- sole member of type_ids. Idempotent: rows already backfilled are untouched.
update public.jobs
set type_ids = array[type_id]
where coalesce(array_length(type_ids, 1), 0) = 0;

alter table public.jobs
  add column if not exists location_ids uuid[] not null default '{}';

do $$ begin
  alter table public.jobs
    add constraint jobs_location_ids_max check (coalesce(array_length(location_ids, 1), 0) <= 5);
exception when duplicate_object then null; end $$;

create index if not exists idx_jobs_location_ids on public.jobs using gin (location_ids);

-- Backfill: every existing job already has one location (location_id).
update public.jobs
set location_ids = array[location_id]
where coalesce(array_length(location_ids, 1), 0) = 0;

alter table public.jobs
  add column if not exists location_branches jsonb not null default '[]';

-- Backfill location_branches from primary location + area if empty
update public.jobs j
set location_branches = jsonb_build_array(
  jsonb_build_object(
    'regency', coalesce((select name from public.job_locations where id = j.location_id), ''),
    'area', coalesce(j.area, '')
  )
)
where location_branches = '[]'::jsonb and location_id is not null;

/* ========================== migrations/038_search_jobs_multi_filter.sql ========================== */
drop function if exists public.search_jobs(text, text[], text[], text[], text[], text[], text[], text[], boolean, text, integer, integer);

create or replace function public.search_jobs(
  p_keyword    text default null,
  p_locations  text[] default null,
  p_areas      text[] default null,
  p_categories text[] default null,
  p_types      text[] default null,
  p_work_modes text[] default null,
  p_experience text[] default null,
  p_education  text[] default null,
  p_featured   boolean default false,
  p_sort       text default 'recommended',
  p_limit      int default 24,
  p_offset     int default 0
)
returns table (
  id                uuid,
  slug              text,
  title             text,
  extra_titles      text[],
  company_name      text,
  company_logo_url  text,
  salary_min        integer,
  salary_max        integer,
  salary_visible    boolean,
  experience        text,
  education         text,
  positions         integer,
  work_mode         text,
  deadline          date,
  area              text,
  apply_whatsapp    text,
  apply_web         boolean,
  publication_start timestamptz,
  created_at        timestamptz,
  category_slugs    text[],
  skills            text[],
  featured_end      timestamptz,
  package_tier      text,
  category_name     text,
  category_slug     text,
  type_name         text,
  location_name     text,
  type_ids          text[],
  location_ids      text[],
  type_names        text[],
  location_names    text[],
  total_count       bigint
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_keyword    text := nullif(btrim(coalesce(p_keyword, '')), '');
  v_locations  text[] := public.search_filter_array(p_locations);
  v_areas      text[] := public.search_filter_array(p_areas);
  v_categories text[] := public.search_filter_array(p_categories);
  v_types      text[] := public.search_filter_array(p_types);
  v_work_modes text[] := public.search_filter_array(p_work_modes);
  v_experience text[] := public.search_filter_array(p_experience);
  v_education  text[] := public.search_filter_array(p_education);
  v_sort       text := lower(coalesce(p_sort, 'recommended'));
  v_limit      int  := greatest(1, least(coalesce(p_limit, 100), 100));
  v_offset     int  := greatest(0, coalesce(p_offset, 0));
  v_tsq        tsquery;
begin
  if v_keyword is not null then
    v_tsq := websearch_to_tsquery('simple', replace(v_keyword, ',', ' OR '));
  end if;

  return query
  select
    j.id, j.slug, j.title, j.extra_titles, j.company_name, j.company_logo_url,
    j.salary_min, j.salary_max, j.salary_visible, j.experience, j.education,
    j.positions, j.work_mode, j.deadline, j.area, j.apply_whatsapp,
    j.apply_web, j.publication_start, j.created_at, j.category_slugs, j.skills,
    j.featured_end,
    pkg.tier   as package_tier,
    cat.name   as category_name,
    cat.slug   as category_slug,
    typ.name   as type_name,
    loc.name   as location_name,
    -- Multi-type / multi-location arrays with names for client-side rendering
    j.type_ids::text[],
    j.location_ids::text[],
    coalesce((
      select array_agg(typ2.name order by typ2.sort_order)
      from unnest(j.type_ids) as tid
      left join public.job_types typ2 on typ2.id = tid
    ), array[]::text[]) as type_names,
    coalesce((
      select array_agg(loc2.name order by loc2.sort_order)
      from unnest(j.location_ids) as lid
      left join public.job_locations loc2 on loc2.id = lid
    ), array[]::text[]) as location_names,
    count(*) over () as total_count
  from public.jobs j
  left join public.job_packages  pkg on pkg.id = j.package_id
  left join public.job_categories cat on cat.id = j.category_id
  left join public.job_types      typ on typ.id = j.type_id
  left join public.job_locations  loc on loc.id = j.location_id
  where
    j.status = 'PUBLISHED'
    and (v_tsq is null or j.search_vector @@ v_tsq)
    and (
      v_locations is null
      or loc.slug = any(v_locations)
      or exists (
        select 1
        from unnest(j.location_ids) as lid
        join public.job_locations jl on jl.id = lid
        where jl.slug = any(v_locations)
      )
      or (v_areas is not null and j.area = any(v_areas))
    )
    and (v_areas is null or j.area = any(v_areas))
    and (
      v_categories is null
      or j.category_slugs && v_categories
      or (
        coalesce(array_length(j.category_slugs, 1), 0) = 0
        and cat.slug = any(v_categories)
      )
    )
    and (
      v_types is null
      or typ.name = any(v_types)
      or exists (
        select 1
        from unnest(j.type_ids) as tid
        join public.job_types jt on jt.id = tid
        where jt.name = any(v_types)
      )
    )
    and (v_work_modes is null or j.work_mode = any(v_work_modes))
    and (v_experience is null or j.experience = any(v_experience))
    and (v_education is null or j.education = any(v_education))
    and (
      not coalesce(p_featured, false)
      or (j.featured_end > now() and pkg.tier in ('premium', 'featured'))
    )
  order by
    case when v_sort = 'recommended' then
      case
        when j.featured_end > now() and pkg.tier = 'premium' then 0
        when j.featured_end > now() and pkg.tier = 'featured' then 1
        else 2
      end
    end asc nulls last,
    case when v_sort = 'recommended' and v_tsq is not null
      then ts_rank_cd(j.search_vector, v_tsq) end desc nulls last,
    case when v_sort = 'newest' then j.publication_start end desc nulls last,
    case when v_sort = 'salary_high' then coalesce(j.salary_max, 0) end desc nulls last,
    case when v_sort = 'salary_low' then coalesce(j.salary_min, 2147483647) end asc nulls last,
    j.publication_start desc nulls last,
    j.created_at desc nulls last,
    j.id
  limit v_limit offset v_offset;
end;
$$;
-- 038 â€” Fix search_jobs RPC to filter on type_ids + location_ids arrays
-- ============================================================================
-- The search_jobs RPC (migration 035) only filtered on the PRIMARY
-- job type (type_id â†’ typ.name) and PRIMARY location (location_id â†’ loc.slug).
-- Extra branches live in location_ids (uuid[]) / type_ids (uuid[]). The page
-- filter sends location SLUGS and type NAMES, so `location_ids && v_locations::uuid[]`
-- never matches. This function also EXISTS-joins those arrays to the taxonomy
-- tables. Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ============================================================================

/* ========================== migrations/039_search_jobs_area_branches.sql ========================== */
-- 039 â€” nested location/area filter: also match branch (secondary) areas
drop function if exists public.search_jobs(text, text[], text[], text[], text[], text[], text[], text[], boolean, text, integer, integer);

create or replace function public.search_jobs(
  p_keyword    text default null,
  p_locations  text[] default null,
  p_areas      text[] default null,
  p_categories text[] default null,
  p_types      text[] default null,
  p_work_modes text[] default null,
  p_experience text[] default null,
  p_education  text[] default null,
  p_featured   boolean default false,
  p_sort       text default 'recommended',
  p_limit      int default 24,
  p_offset     int default 0
)
returns table (
  id uuid, slug text, title text, extra_titles text[], company_name text,
  company_logo_url text, salary_min integer, salary_max integer, salary_visible boolean,
  experience text, education text, positions integer, work_mode text, deadline date,
  area text, apply_whatsapp text, apply_web boolean, publication_start timestamptz,
  created_at timestamptz, category_slugs text[], skills text[], featured_end timestamptz,
  package_tier text, category_name text, category_slug text, type_name text,
  location_name text, type_ids text[], location_ids text[], type_names text[],
  location_names text[], total_count bigint
)
language plpgsql stable security invoker set search_path = public
as $$
declare
  v_keyword    text := nullif(btrim(coalesce(p_keyword, '')), '');
  v_locations  text[] := public.search_filter_array(p_locations);
  v_areas      text[] := public.search_filter_array(p_areas);
  v_categories text[] := public.search_filter_array(p_categories);
  v_types      text[] := public.search_filter_array(p_types);
  v_work_modes text[] := public.search_filter_array(p_work_modes);
  v_experience text[] := public.search_filter_array(p_experience);
  v_education  text[] := public.search_filter_array(p_education);
  v_sort       text := lower(coalesce(p_sort, 'recommended'));
  v_limit      int  := greatest(1, least(coalesce(p_limit, 100), 100));
  v_offset     int  := greatest(0, coalesce(p_offset, 0));
  v_tsq        tsquery;
begin
  if v_keyword is not null then
    v_tsq := websearch_to_tsquery('simple', replace(v_keyword, ',', ' OR '));
  end if;

  return query
  select
    j.id, j.slug, j.title, j.extra_titles, j.company_name, j.company_logo_url,
    j.salary_min, j.salary_max, j.salary_visible, j.experience, j.education,
    j.positions, j.work_mode, j.deadline, j.area, j.apply_whatsapp,
    j.apply_web, j.publication_start, j.created_at, j.category_slugs, j.skills,
    j.featured_end, pkg.tier as package_tier, cat.name as category_name,
    cat.slug as category_slug, typ.name as type_name, loc.name as location_name,
    j.type_ids::text[], j.location_ids::text[],
    coalesce((select array_agg(typ2.name order by typ2.sort_order) from unnest(j.type_ids) as tid left join public.job_types typ2 on typ2.id = tid), array[]::text[]) as type_names,
    coalesce((select array_agg(loc2.name order by loc2.sort_order) from unnest(j.location_ids) as lid left join public.job_locations loc2 on loc2.id = lid), array[]::text[]) as location_names,
    count(*) over () as total_count
  from public.jobs j
  left join public.job_packages  pkg on pkg.id = j.package_id
  left join public.job_categories cat on cat.id = j.category_id
  left join public.job_types      typ on typ.id = j.type_id
  left join public.job_locations  loc on loc.id = j.location_id
  where
    j.status = 'PUBLISHED'
    and (v_tsq is null or j.search_vector @@ v_tsq)
    and (
      v_locations is null
      or loc.slug = any(v_locations)
      or exists (select 1 from unnest(j.location_ids) as lid join public.job_locations jl on jl.id = lid where jl.slug = any(v_locations))
    )
    and (
      v_areas is null
      or j.area = any(v_areas)
      or exists (select 1 from jsonb_array_elements(coalesce(j.location_branches, '[]'::jsonb)) as b where b->>'area' = any(v_areas))
    )

    and (
      v_categories is null
      or j.category_slugs && v_categories
      or (coalesce(array_length(j.category_slugs, 1), 0) = 0 and cat.slug = any(v_categories))
    )
    and (
      v_types is null
      or typ.name = any(v_types)
      or exists (select 1 from unnest(j.type_ids) as tid join public.job_types jt on jt.id = tid where jt.name = any(v_types))
    )
    and (v_work_modes is null or j.work_mode = any(v_work_modes))
    and (v_experience is null or j.experience = any(v_experience))
    and (v_education is null or j.education = any(v_education))
    and (not coalesce(p_featured, false) or (j.featured_end > now() and pkg.tier in ('premium', 'featured')))
  order by
    case when v_sort = 'recommended' then case when j.featured_end > now() and pkg.tier = 'premium' then 0 when j.featured_end > now() and pkg.tier = 'featured' then 1 else 2 end end asc nulls last,
    case when v_sort = 'recommended' and v_tsq is not null then ts_rank_cd(j.search_vector, v_tsq) end desc nulls last,
    case when v_sort = 'newest' then j.publication_start end desc nulls last,
    case when v_sort = 'salary_high' then coalesce(j.salary_max, 0) end desc nulls last,
    case when v_sort = 'salary_low' then coalesce(j.salary_min, 2147483647) end asc nulls last,
    j.publication_start desc nulls last,
    j.created_at desc nulls last,
    j.id
  limit v_limit offset v_offset;
end;
$$;

/* ========================== migrations/040_search_jobs_branch_count.sql ========================== */
-- 040 â€” expose the number of submitted branches to /jobs cards
drop function if exists public.search_jobs(text, text[], text[], text[], text[], text[], text[], text[], boolean, text, integer, integer);

create or replace function public.search_jobs(
  p_keyword    text default null,
  p_locations  text[] default null,
  p_areas      text[] default null,
  p_categories text[] default null,
  p_types      text[] default null,
  p_work_modes text[] default null,
  p_experience text[] default null,
  p_education  text[] default null,
  p_featured   boolean default false,
  p_sort       text default 'recommended',
  p_limit      int default 24,
  p_offset     int default 0
)
returns table (
  id uuid, slug text, title text, extra_titles text[], company_name text,
  company_logo_url text, salary_min integer, salary_max integer, salary_visible boolean,
  experience text, education text, positions integer, work_mode text, deadline date,
  area text, apply_whatsapp text, apply_web boolean, publication_start timestamptz,
  created_at timestamptz, category_slugs text[], skills text[], featured_end timestamptz,
  package_tier text, category_name text, category_slug text, type_name text,
  location_name text, type_ids text[], location_ids text[], type_names text[],
  location_names text[], branch_count integer, total_count bigint
)
language plpgsql stable security invoker set search_path = public
as $$
declare
  v_keyword    text := nullif(btrim(coalesce(p_keyword, '')), '');
  v_locations  text[] := public.search_filter_array(p_locations);
  v_areas      text[] := public.search_filter_array(p_areas);
  v_categories text[] := public.search_filter_array(p_categories);
  v_types      text[] := public.search_filter_array(p_types);
  v_work_modes text[] := public.search_filter_array(p_work_modes);
  v_experience text[] := public.search_filter_array(p_experience);
  v_education  text[] := public.search_filter_array(p_education);
  v_sort       text := lower(coalesce(p_sort, 'recommended'));
  v_limit      int  := greatest(1, least(coalesce(p_limit, 100), 100));
  v_offset     int  := greatest(0, coalesce(p_offset, 0));
  v_tsq        tsquery;
begin
  if v_keyword is not null then
    v_tsq := websearch_to_tsquery('simple', replace(v_keyword, ',', ' OR '));
  end if;

  return query
  select
    j.id, j.slug, j.title, j.extra_titles, j.company_name, j.company_logo_url,
    j.salary_min, j.salary_max, j.salary_visible, j.experience, j.education,
    j.positions, j.work_mode, j.deadline, j.area, j.apply_whatsapp,
    j.apply_web, j.publication_start, j.created_at, j.category_slugs, j.skills,
    j.featured_end, pkg.tier as package_tier, cat.name as category_name,
    cat.slug as category_slug, typ.name as type_name, loc.name as location_name,
    j.type_ids::text[], j.location_ids::text[],
    coalesce((select array_agg(typ2.name order by typ2.sort_order) from unnest(j.type_ids) as tid left join public.job_types typ2 on typ2.id = tid), array[]::text[]),
    coalesce((select array_agg(loc2.name order by loc2.sort_order) from unnest(j.location_ids) as lid left join public.job_locations loc2 on loc2.id = lid), array[]::text[]),
    coalesce(
      nullif(case when jsonb_typeof(j.location_branches) = 'array' then jsonb_array_length(j.location_branches) else 0 end, 0),
      nullif(cardinality(j.location_ids), 0),
      case when j.location_id is not null then 1 else 0 end
    ) as branch_count,
    count(*) over () as total_count
  from public.jobs j
  left join public.job_packages  pkg on pkg.id = j.package_id
  left join public.job_categories cat on cat.id = j.category_id
  left join public.job_types      typ on typ.id = j.type_id
  left join public.job_locations  loc on loc.id = j.location_id
  where
    j.status = 'PUBLISHED'
    and (v_tsq is null or j.search_vector @@ v_tsq)
    and (
      v_locations is null
      or loc.slug = any(v_locations)
      or exists (select 1 from unnest(j.location_ids) as lid join public.job_locations jl on jl.id = lid where jl.slug = any(v_locations))
    )
    and (
      v_areas is null
      or j.area = any(v_areas)
      or exists (select 1 from jsonb_array_elements(coalesce(j.location_branches, '[]'::jsonb)) as b where b->>'area' = any(v_areas))
    )
    and (
      v_categories is null
      or j.category_slugs && v_categories
      or (coalesce(array_length(j.category_slugs, 1), 0) = 0 and cat.slug = any(v_categories))
    )
    and (
      v_types is null
      or typ.name = any(v_types)
      or exists (select 1 from unnest(j.type_ids) as tid join public.job_types jt on jt.id = tid where jt.name = any(v_types))
    )
    and (v_work_modes is null or j.work_mode = any(v_work_modes))
    and (v_experience is null or j.experience = any(v_experience))
    and (v_education is null or j.education = any(v_education))
    and (not coalesce(p_featured, false) or (j.featured_end > now() and pkg.tier in ('premium', 'featured')))
  order by
    case when v_sort = 'recommended' then case when j.featured_end > now() and pkg.tier = 'premium' then 0 when j.featured_end > now() and pkg.tier = 'featured' then 1 else 2 end end asc nulls last,
    case when v_sort = 'recommended' and v_tsq is not null then ts_rank_cd(j.search_vector, v_tsq) end desc nulls last,
    case when v_sort = 'newest' then j.publication_start end desc nulls last,
    case when v_sort = 'salary_high' then coalesce(j.salary_max, 0) end desc nulls last,
    case when v_sort = 'salary_low' then coalesce(j.salary_min, 2147483647) end asc nulls last,
    j.publication_start desc nulls last,
    j.created_at desc nulls last,
    j.id
  limit v_limit offset v_offset;
end;
$$;
