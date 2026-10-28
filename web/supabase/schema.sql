-- ===========================================================================
-- BaliKerja — Supabase schema (docs/BALI_KERJA_BUILD_SPEC.md §47)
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
    'CHANGES_REQUESTED', -- admin returned for edits (§29)
    'EXPIRED',          -- publication_end reached (§48)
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
-- Admins (§45). Supabase Auth (auth.users) owns credentials + sessions;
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
-- Companies (§31, §56 duplicate detection by normalized name+phone)
-- ---------------------------------------------------------------------------
create table if not exists public.companies (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  name_normalized text not null,             -- lower(trim(name)) for dup detection (§56)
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
-- Taxonomy: categories, locations (regencies + areas), job types (§19–20)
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
-- Packages (§3). Prices/durations CMS-configurable via this table (§54).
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
-- Jobs (§10–14, §23, §39, §47, §48)
-- ---------------------------------------------------------------------------
-- ============================================================================
-- Search helper (migration 034) — folds a text[] into a text for the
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

  -- Job content (§10)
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

  -- Location (§19)
  location_id       uuid not null references public.job_locations(id),
  location_ids      uuid[] not null default '{}',
  location_branches jsonb not null default '[]',
  area              text not null,

  -- Application methods (§11) — at least one required
  apply_whatsapp    text,
  apply_email       text,
  apply_url         text,
  apply_web         boolean not null default false,  -- applicants apply on-site with CV upload
  check (coalesce(apply_whatsapp,'') <> '' or coalesce(apply_email,'') <> '' or coalesce(apply_url,'') <> '' or apply_web),

  -- Company (§12)
  company_id        uuid references public.companies(id),
  company_name      text not null,           -- denormalized snapshot
  company_logo_url  text,

  -- Optional employer-uploaded poster image (§53, migration 022)
  poster_url        text,

  -- Additional role titles for the same posting (§10, migration 025) — the
  -- primary `title` stays the headline (slug/SEO); these are extra roles that
  -- are shown and searched with equal weight.
  extra_titles      text[] not null default '{}' constraint jobs_extra_titles_max check (coalesce(array_length(extra_titles, 1), 0) <= 10),

  -- Package + lifecycle (§3, §13, §48)
  package_id        uuid references public.job_packages(id),
  submission_id     uuid,                    -- FK added after job_submissions
  publication_start timestamptz,
  publication_end   timestamptz,
  featured_start    timestamptz,
  featured_end      timestamptz,

  -- Moderation (§29)
  reviewed_by       uuid references public.admins(id),
  reviewed_at       timestamptz,
  rejection_reason  text,

  -- Private management URL (§14)
  management_token  text not null unique default encode(gen_random_bytes(24), 'hex'),

  -- Search (§72) — title + additional role titles + description + company + skills.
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
-- Risk flags (§26 anti-scam moderation)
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
-- Submissions (one employer journey: form → package → pay → review)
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
-- Payments (§5–6, §77). Provider-abstracted: provider + external_id keys.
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
  processed_at    timestamptz,               -- null = unprocessed (idempotency §44)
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
-- Seeker-side interactions (§24, analytics)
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
-- Banners (§33) + impressions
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
  bg_color    text,                                -- custom ticker background (#hex) — null = style preset
  text_color  text,                                -- custom ticker text color (#hex) — null = inherit
  starts_at   timestamptz,
  ends_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_announcement_active on public.announcement_banners(is_active, starts_at, ends_at);

-- ---------------------------------------------------------------------------
-- CMS + settings + translations (§32, §54, §61)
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
-- Notifications + email templates (§36–37, §63 architecture)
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
-- Audit log (§46)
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
-- Community events hub (migration 023) — job fairs, walk-in interviews,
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
-- ROW LEVEL SECURITY (§44, §45 — server-side enforcement, not route hiding)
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

-- Auto-detect risk signals for a job (§26). Returns JSON array of {flag, severity, detail}.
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
-- STORAGE (§53): buckets + policies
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
-- SEED DATA (§3 packages, §19 locations, §20 categories, §10 job types)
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
-- §015: Seed the three legal pages (terms / privacy / faq) with the platform
-- default content, generated from web/components/legal/legal-view.tsx via
-- scripts/gen-legal-seed.mjs (single source of truth).
-- Idempotent: existing rows (admin-edited content) are never overwritten.
-- ---------------------------------------------------------------------------
insert into public.cms_pages (slug, title_id, title_en, body_id, body_en, is_published)
values
  ('terms', 'Syarat & Ketentuan', 'Terms & Conditions',
   '[{"title":"1. Definisi","body":["\"Platform\", \"kami\", atau \"BaliKerja\" adalah situs web BaliKerja (termasuk domain dan subdomainnya) yang menghubungkan pemberi kerja dengan pencari kerja di wilayah Bali, Indonesia.","\"Pemberi Kerja\" adalah individu atau badan usaha yang memasang lowongan kerja di Platform. \"Pencari Kerja\" adalah individu yang mengakses atau melamar lowongan melalui Platform.","\"Link Kelola Lowongan\" adalah tautan privat yang diberikan kepada Pemberi Kerja untuk mengelola lowongan dan melihat data pelamar."]},{"title":"2. Penggunaan Layanan","body":["Pencari Kerja dapat mengakses dan melamar lowongan secara gratis tanpa registrasi. Layanan berbayar hanya berlaku untuk Pemberi Kerja yang memasang lowongan.","Dengan menggunakan Platform, Anda menyatakan setidaknya berusia 17 tahun dan memiliki kapasitas hukum untuk mengikatkan diri pada ketentuan ini.","Anda setuju untuk tidak menggunakan Platform untuk tujuan yang melanggar hukum, menyesatkan, atau merugikan pengguna lain."]},{"title":"3. Pemasangan Lowongan & Proses Moderasi","body":["Sebelum lowongan ditayangkan, Pemberi Kerja wajib mengisi formulir pemasangan lengkap, menyelesaikan pembayaran, dan mencentang persetujuan Syarat & Ketentuan. Lowongan yang telah dibayar masuk ke antrean moderasi admin.","BaliKerja berhak menyetujui, meminta perubahan, atau menolak lowongan apa pun demi menjaga kualitas dan keamanan Platform. Lowongan yang ditolak akan dana dikembalikan penuh (lihat bagian 6).","Pemberi Kerja bertanggung jawab penuh atas keakuratan, keabsahan, dan legalitas informasi lowongan, termasuk gaji, lokasi, persyaratan, dan metode lamaran. Lowongan harus untuk posisi yang benar-benar tersedia."]},{"title":"4. Larangan Konten Lowongan","body":["Dilarang memasang lowongan yang: fiktif atau menyesatkan; meminta pembayaran, deposit, atau pembelian produk dari pencari kerja dalam bentuk apa pun; melanggar hukum Republik Indonesia; diskriminatif berdasarkan SARA, jenis kelamin, atau status disabilitas; melibatkan pekerja di bawah umur; atau mengandung skema multi-level marketing / penghasilan cepat tanpa pekerjaan jelas.","Pelanggaran dapat berakibat penolakan lowongan tanpa refund (jika terbukti penipuan), penghapusan lowongan yang sedang tayang, dan pemblokiran dari Platform."]},{"title":"5. Link Kelola Lowongan & Data Pelamar","body":["Tautan pengelolaan bersifat rahasia dan menjadi satu-satunya akses Pemberi Kerja untuk mengelola lowongan serta melihat daftar pelamar. Tautan ini dikirim ke email yang didaftarkan saat pemasangan — Pemberi Kerja wajib memastikan email yang dimasukkan benar.","Pemberi Kerja bertanggung jawab menjaga kerahasiaan tautan. Siapa pun yang memiliki tautan dapat mengakses data pelamar, termasuk CV. BaliKerja tidak bertanggung jawab atas penyalahgunaan akibat kelalaian Pemberi Kerja.","Pemberi Kerja hanya boleh menggunakan data pelamar (nama, kontak, CV) untuk keperluan rekrutmen lowongan terkait, dan wajib mematuhi UU Perlindungan Data Pribadi (UU PDP) dalam mengelolanya. Data tidak boleh dijual atau dibagikan kepada pihak ketiga."]},{"title":"6. Pembayaran & Pengembalian Dana","body":["Biaya publikasi lowongan dihitung berdasarkan paket yang dipilih saat pemasangan dan dibayarkan di muka melalui mitra pembayaran Midtrans. Instruksi pembayaran berlaku selama 24 jam sejak transaksi dibuat; transaksi yang tidak dibayar dalam periode tersebut kedaluwarsa dan harus dibuat ulang.","Jika lowongan ditolak admin, pembayaran dikembalikan penuh secara otomatis ke metode pembayaran asli melalui mekanisme refund/pembatalan Midtrans.","Setelah lowongan disetujui dan ditayangkan, biaya publikasi tidak dapat dikembalikan dalam kondisi apa pun, termasuk lowongan yang dihentikan lebih awal oleh Pemberi Kerja, lowongan yang kedaluwarsa secara alami, atau lowongan yang dihapus karena pelanggaran setelah tayang."]},{"title":"7. Masa Tayang & Pengarsipan Lowongan","body":["Masa tayang lowongan mengikuti durasi paket yang dipilih. Setelah masa tayang berakhir, lowongan ditandai \"Ditutup\" dan halaman detailnya masih dapat diakses publik selama 90 hari, kemudian diarsipkan secara otomatis dari situs.","Pemberi Kerja dapat memeriksa status lowongan kapan pun melalui Link Kelola Lowongan."]},{"title":"8. Peran BaliKerja & Batasan Tanggung Jawab","body":["BaliKerja bertindak semata-mata sebagai perantara (marketplace) iklan lowongan dan tidak terlibat dalam proses seleksi, wawancara, maupun hubungan kerja antara Pemberi Kerja dan Pencari Kerja. Tidak ada hubungan kerja, kemitraan, atau keterwakilan apa pun antara BaliKerja dengan Pemberi Kerja.","Meskipun setiap lowongan melalui proses moderasi, BaliKerja tidak menjamin keabsahan penuh setiap Pemberi Kerja maupun keberhasilan mendapatkan pekerjaan. Pencari Kerja dianjurkan berhati-hati: pemberi kerja sungguhan tidak akan pernah meminta pembayaran untuk melamar. Laporkan lowongan mencurigakan melalui tombol \"Lapor\".","Sejauh diizinkan oleh hukum yang berlaku, total tanggung jawab BaliKerja atas kerugian apa pun dibatasi maksimal sebesar biaya publikasi yang telah dibayarkan oleh Pemberi Kerja dalam 12 bulan terakhir.","Platform disediakan \"sebagaimana adanya\". BaliKerja tidak menjamin layanan bebas gangguan dan dapat mengubah, menghentikan sementara, atau menghentikan fitur tertentu dengan atau tanpa pemberitahuan."]},{"title":"9. Penangguhan & Pengakhiran","body":["BaliKerja berhak membatasi, menangguhkan, atau menghentikan akses pengguna yang melanggar ketentuan ini, menipu, atau membahayakan pengguna lain, tanpa ganti rugi."]},{"title":"10. Perubahan Ketentuan","body":["BaliKerja dapat memperbarui ketentuan ini dari waktu ke waktu. Versi terbaru selalu tersedia di halaman ini, dan penggunaan Platform berkelanjutan dianggap sebagai persetujuan terhadap versi terbaru."]},{"title":"11. Hukum yang Berlaku & Kontak","body":["Ketentuan ini diatur dan ditafsirkan berdasarkan hukum Republik Indonesia. Sengketakan diselesaikan secara musyawarah; bila tidak tercapai, tunduk pada yurisdiksi pengadilan Indonesia.","Pertanyaan mengenai ketentuan ini dapat disampaikan melalui halaman Kontak atau kontak resmi yang tercantum di situs."]}]',
   '[{"title":"1. Definitions","body":["\"Platform\", \"we\", or \"BaliKerja\" means the BaliKerja website (including its domains and subdomains) that connects employers with job seekers in Bali, Indonesia.","\"Employer\" means an individual or entity that posts a vacancy on the Platform. \"Job Seeker\" means an individual who accesses or applies to vacancies through the Platform.","\"Manage Job Link\" means the private link given to the Employer to manage a listing and view applicant data."]},{"title":"2. Use of the Service","body":["Job Seekers can browse and apply to vacancies for free, with no registration. Paid services apply only to Employers posting vacancies.","By using the Platform, you confirm that you are at least 17 years old and have the legal capacity to be bound by these terms.","You agree not to use the Platform for any unlawful, misleading, or harmful purpose."]},{"title":"3. Posting Listings & Moderation","body":["Before a listing goes live, the Employer must complete the posting form, complete payment, and check the box agreeing to these Terms & Conditions. Paid listings enter the admin moderation queue.","BaliKerja may approve, request changes to, or reject any listing to keep the Platform safe and high quality. Rejected listings receive a full refund (see section 6).","Employers are fully responsible for the accuracy, legitimacy, and legality of the listing information, including salary, location, requirements, and application method. Listings must be for genuinely available positions."]},{"title":"4. Prohibited Listing Content","body":["Prohibited listings include: fake or misleading vacancies; any posting that asks job seekers for payment, a deposit, or product purchases; content violating Indonesian law; discrimination based on ethnicity, religion, gender, or disability; child labor; or MLM / get-rich-quick schemes with no clear job.","Violations may result in rejection without refund (in proven fraud cases), removal of a live listing, and blocking from the Platform."]},{"title":"5. Manage Job Link & Applicant Data","body":["The management link is secret and is the Employer''s only access to manage the listing and view the applicant list. It is sent to the email registered during posting — Employers must make sure the email entered is correct.","Employers are responsible for keeping the link confidential. Anyone holding the link can access applicant data, including CVs. BaliKerja is not liable for misuse caused by the Employer''s negligence.","Employers may use applicant data (name, contact, CV) only for recruiting for the related vacancy, and must comply with the Indonesian Personal Data Protection Law (UU PDP). Data must not be sold or shared with third parties."]},{"title":"6. Payments & Refunds","body":["Publication fees follow the package chosen at posting and are paid upfront through our payment partner Midtrans. Payment instructions are valid for 24 hours from transaction creation; unpaid transactions expire and must be recreated.","If an administrator rejects the listing, the payment is automatically refunded in full to the original payment method (via Midtrans refund or transaction cancellation).","Once a listing is approved and published, the fee is non-refundable under any circumstance, including early termination by the Employer, natural expiration, or removal for post-publication violations."]},{"title":"7. Listing Duration & Archiving","body":["A listing runs for the duration of the chosen package. After the window ends, the listing is marked \"Closed\"; its detail page remains publicly accessible for 90 days, after which it is automatically archived from the site.","Employers can check a listing''s status at any time via their Manage Job Link."]},{"title":"8. Role of BaliKerja & Limitation of Liability","body":["BaliKerja acts solely as an intermediary job-advertising marketplace and is not involved in the selection, interview, or employment relationship between Employers and Job Seekers. No employment, partnership, or agency relationship exists between BaliKerja and Employers.","Although every listing passes moderation, BaliKerja does not fully guarantee the legitimacy of every Employer or the success of any job search. Job Seekers should stay alert: a genuine employer will never ask you to pay to apply. Report suspicious listings using the \"Report\" button.","To the extent permitted by applicable law, BaliKerja''s total liability for any claim is limited to the publication fees actually paid by the Employer in the last 12 months.","The Platform is provided \"as is\". BaliKerja does not guarantee uninterrupted service and may change, suspend, or discontinue features with or without notice."]},{"title":"9. Suspension & Termination","body":["BaliKerja may restrict, suspend, or terminate access for users who violate these terms, commit fraud, or endanger other users, without compensation."]},{"title":"10. Changes to These Terms","body":["BaliKerja may update these terms from time to time. The latest version is always available on this page, and continued use of the Platform constitutes acceptance of the latest version."]},{"title":"11. Governing Law & Contact","body":["These terms are governed by and construed under the laws of the Republic of Indonesia. Disputes are resolved amicably first; otherwise they fall under the jurisdiction of Indonesian courts.","Questions about these terms can be sent via the Contact page or the official contact details listed on the site."]}]',
   true),
  ('privacy', 'Kebijakan Privasi', 'Privacy Policy',
   '[{"title":"1. Data yang Kami Kumpulkan","body":["Dari pemberi kerja: nama perusahaan, deskripsi lowongan, rentang gaji, nama/email/telepon kontak, situs web/Instagram perusahaan, dan logo (opsional).","Dari pencari kerja: tidak ada data pribadi yang wajib — tanpa registrasi, tanpa akun. Lamaran dikirim langsung ke pemberi kerja (WhatsApp/email) dan tidak melewati server kami.","Data teknis terbatas: alamat IP (untuk pembatasan laju spam) dan laporan lowongan yang Anda kirim."]},{"title":"2. Pembayaran","body":["Pembayaran diproses oleh Midtrans (penyedia pembayaran pihak ketiga). Kami tidak pernah menyimpan nomor kartu atau kredensial pembayaran Anda — hanya status transaksi dan ID pesanan."]},{"title":"3. Penggunaan Data","body":["Data kontak pemberi kerja ditampilkan pada lowongan agar pencari kerja dapat melamar, dan digunakan admin untuk verifikasi lowongan.","Kami tidak menjual atau membagikan data pribadi kepada pihak ketiga untuk pemasaran."]},{"title":"4. Penyimpanan & Retensi","body":["Lowongan yang ditutup tetap terlihat di situs publik hingga 90 hari, kemudian diarsipkan. Data transaksi disimpan untuk keperluan pembukuan dan rekonsiliasi pembayaran.","Anda dapat meminta penghapusan data kontak perusahaan dengan menghubungi kami."]},{"title":"5. Keamanan","body":["Akses admin dilindungi autentikasi dan pembatasan peran. Koneksi terenkripsi (HTTPS). Tautan pengelolaan lowongan menggunakan token acak yang sulit ditebak."]},{"title":"6. Hak Anda & Kontak","body":["Anda dapat meminta akses, koreksi, atau penghapusan data pribadi Anda dengan menghubungi kami melalui halaman Kontak."]}]',
   '[{"title":"1. Data We Collect","body":["From employers: company name, job description, salary range, contact name/email/phone, company website/Instagram, and optional logo.","From job seekers: no personal data is required — no registration, no account. Applications go directly to the employer (WhatsApp/email) and never pass through our servers.","Limited technical data: IP address (for spam rate-limiting) and any job reports you submit."]},{"title":"2. Payments","body":["Payments are processed by Midtrans (a third-party payment provider). We never store your card numbers or payment credentials — only the transaction status and order ID."]},{"title":"3. How Data Is Used","body":["Employer contact details are shown on the listing so job seekers can apply, and are used by administrators to verify listings.","We do not sell or share personal data with third parties for marketing."]},{"title":"4. Storage & Retention","body":["Closed listings remain visible on the public site for 90 days, then are archived. Transaction data is retained for bookkeeping and payment reconciliation.","You may request deletion of company contact data by contacting us."]},{"title":"5. Security","body":["Admin access is protected by authentication and role restrictions. All connections are encrypted (HTTPS). Job management links use unguessable random tokens."]},{"title":"6. Your Rights & Contact","body":["You may request access to, correction of, or deletion of your personal data by contacting us via the Contact page."]}]',
   true),
  ('faq', 'Pertanyaan Umum', 'FAQ',
   '[{"title":"Apakah BaliKerja gratis?","body":["Ya, 100% gratis untuk pencari kerja — tanpa registrasi, tanpa akun. Anda langsung melamar ke pemberi kerja via WhatsApp atau email."]},{"title":"Berapa biaya pasang lowongan?","body":["Paket dimulai dari Rp5.000 dengan masa tayang 90 hari. Ada juga paket unggulan untuk visibilitas lebih. Lihat semua paket di halaman Pasang Lowongan."]},{"title":"Berapa lama lowongan tayang?","body":["Setelah disetujui admin, lowongan tayang sesuai durasi paket (umumnya 90 hari). Setelah masa tayang berakhir, lowongan ditandai \"Ditutup\" dan tetap dapat dilihat di halaman detailnya hingga 90 hari."]},{"title":"Apakah dana dikembalikan jika lowongan ditolak?","body":["Ya. Jika admin menolak lowongan Anda, pembayaran dikembalikan penuh secara otomatis ke metode pembayaran asli. Jika lowongan disetujui dan tayang, biaya tidak dapat dikembalikan."]},{"title":"Kapan lowongan saya ditayangkan?","body":["Admin meninjau setiap lowongan yang dibayar, umumnya dalam hitungan jam setelah pembayaran. Anda bisa memantau statusnya kapan pun lewat tautan pengelolaan yang Anda terima setelah memasang lowongan."]},{"title":"Bagaimana saya tahu lowongan ini asli?","body":["Semua lowongan ditinjau admin sebelum tayang, dan lowongan yang melanggar aturan ditolak. Tetap gunakan kehati-hatian: pemberi kerja sungguhan tidak akan meminta Anda membayar untuk melamar. Gunakan tombol \"Lapor\" jika menemukan lowongan mencurigakan."]},{"title":"Saya kehilangan tautan pengelolaan, bagaimana?","body":["Hubungi kami melalui halaman Kontak dengan menyertakan email dan nomor telepon yang Anda gunakan saat memasang lowongan, serta judul lowongannya."]}]',
   '[{"title":"Is BaliKerja free?","body":["Yes, 100% free for job seekers — no registration, no account. You apply directly to the employer via WhatsApp or email."]},{"title":"How much does it cost to post a job?","body":["Packages start from IDR 5,000 with a 30-day listing window. Featured packages are available for extra visibility. See all packages on the Post a Job page."]},{"title":"How long is a job listed?","body":["After admin approval, the listing runs for the package duration (usually 90 days). When the window ends, the listing is marked \"Closed\" and stays viewable on its detail page for 90 days."]},{"title":"Do I get a refund if my job is rejected?","body":["Yes. If an administrator rejects your listing, the payment is automatically refunded in full to the original payment method. Once approved and published, the fee is non-refundable."]},{"title":"When will my job go live?","body":["Admins review every paid listing, usually within hours of payment. You can track the status any time via the management link you received when posting."]},{"title":"How do I know a job is legitimate?","body":["Every listing is reviewed by an administrator before it goes live, and rule-breaking listings are rejected. Still, be careful: a real employer will never ask you to pay to apply. Use the \"Report\" button if a listing looks suspicious."]},{"title":"I lost my management link — what now?","body":["Contact us via the Contact page with the email and phone number you used when posting, plus the job title."]}]',
   true)
on conflict (slug) do nothing;

-- ============================================================================
-- Search RPC (migration 035) — filtering, ranking and pagination in SQL.
-- See supabase/migrations/035_search_jobs_rpc.sql for the full rationale.
-- ============================================================================
-- ============================================================================
-- 035 — One search RPC: filter, rank and paginate published jobs in SQL.
--
-- WHY
-- ---
-- `/jobs?q=…` used to fetch up to 100 rows and let the browser filter, sort
-- and paginate them. That put the whole result set in the Worker's memory and
-- CPU budget on every request (measured 57–1054 ms CPU per invocation) and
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
--   `to_tsvector('simple', …)` (migrations 025/034), so the query MUST use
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
-- locations, categories, types, … at once.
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