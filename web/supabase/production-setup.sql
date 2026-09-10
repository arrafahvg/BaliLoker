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
create table if not exists public.jobs (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique,
  status            public.job_status not null default 'DRAFT',

  -- Job content (§10)
  title             text not null,
  category_id       uuid not null references public.job_categories(id),
  type_id           uuid not null references public.job_types(id),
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

  -- Search (§72)
  search_vector     tsvector generated always as (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(company_name,''))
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
create index if not exists idx_jobs_location      on public.jobs(location_id);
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
values ('logos', 'logos', true), ('banners', 'banners', true)
on conflict (id) do nothing;

drop policy if exists "public read logos" on storage.objects;
create policy "public read logos" on storage.objects
  for select using (bucket_id in ('logos','banners'));
drop policy if exists "admin write logos" on storage.objects;
create policy "admin write logos" on storage.objects
  for insert to authenticated with check (bucket_id in ('logos','banners') and public.is_admin());


-- ===========================================================================
-- SEED DATA (§3 packages, §19 locations, §20 categories, §10 job types)
-- ===========================================================================
insert into public.job_packages (code, price_idr, duration_days, featured_days, tier, sort_order, tagline, features) values
  ('BASIC',    5000,  30, 0, 'normal',   1, 'Standard listing', array['Standard listing','Search visibility','Job detail page','30 days live']),
  ('FEATURED', 15000, 30, 7, 'featured', 2, '7 days featured', array['Featured badge','Priority placement','Homepage featured section','7 days featured, then standard']),
  ('PREMIUM',  35000, 30, 30, 'premium', 3, '30 days featured', array['Priority placement','Featured badge','Highlighted card','Homepage premium section','30 days featured'])
on conflict (code) do nothing;

insert into public.job_types (name, sort_order) values
  ('Full-time',1),('Part-time',2),('Contract',3),('Temporary',4),('Internship',5),('Freelance',6),('Daily Worker',7)
on conflict (name) do nothing;

insert into public.job_categories (slug, name, icon, sort_order) values
  ('hospitality-tourism','Hospitality & Tourism','Palmtree',1),
  ('hotel-villa','Hotel & Villa','Building2',2),
  ('restaurant-fnb','Restaurant & F&B','UtensilsCrossed',3),
  ('retail','Retail','ShoppingBag',4),
  ('sales','Sales','TrendingUp',5),
  ('marketing','Marketing','Megaphone',6),
  ('administration','Administration','FileText',7),
  ('finance-accounting','Finance & Accounting','Calculator',8),
  ('human-resources','Human Resources','Users',9),
  ('it-technology','IT & Technology','Laptop',10),
  ('design-creative','Design & Creative','Palette',11),
  ('education','Education','GraduationCap',12),
  ('healthcare','Healthcare','HeartPulse',13),
  ('engineering','Engineering','Wrench',14),
  ('construction','Construction','HardHat',15),
  ('logistics','Logistics','Truck',16),
  ('customer-service','Customer Service','Headphones',17),
  ('security','Security','ShieldCheck',18),
  ('driver','Driver','Car',19),
  ('internship','Internship','Sparkles',20),
  ('freelance','Freelance','Briefcase',21),
  ('remote','Remote','Globe',22)
on conflict (slug) do nothing;

insert into public.job_locations (slug, name, areas, sort_order) values
  ('badung','Badung',array['Canggu','Seminyak','Kuta','Legian','Jimbaran','Nusa Dua','Uluwatu','Kerobokan','Berawa','Pecatu'],1),
  ('denpasar','Denpasar',array['Sanur','Renon','Kuta','Sumerta'],2),
  ('gianyar','Gianyar',array['Ubud','Sukawati','Tegallalang'],3),
  ('tabanan','Tabanan',array['Tanah Lot','Soka'],4),
  ('buleleng','Buleleng',array['Singaraja','Lovina'],5),
  ('bangli','Bangli',array['Kintamani'],6),
  ('jembrana','Jembrana',array['Negara','Medewi'],7),
  ('karangasem','Karangasem',array['Amed','Candidasa'],8),
  ('klungkung','Klungkung',array['Nusa Penida','Nusa Lembongan'],9)
on conflict (slug) do nothing;

insert into public.system_settings (key, value) values
  ('pricing', '{"currency":"IDR","packages":["BASIC","FEATURED","PREMIUM"]}'),
  ('posting_limits', '{"max_active_per_company":50,"max_positions":99}'),
  ('site', '{"name":"BaliKerja","contact_email":"admin@balikerja.id"}')
on conflict (key) do nothing;

/* ========================== migrations/002_package_copy.sql ========================== */
-- Migration 002: CMS-configurable package copy (§3, §54)
-- Run in Supabase SQL Editor after 001 (or full schema.sql on fresh projects).
alter table public.job_packages add column if not exists tagline text not null default '';
alter table public.job_packages add column if not exists features text[] not null default '{}';

update public.job_packages set tagline='Standard listing', features=array['Standard listing','Search visibility','Job detail page','30 days live'] where code='BASIC';
update public.job_packages set tagline='7 days featured', features=array['Featured badge','Priority placement','Homepage featured section','7 days featured, then standard'] where code='FEATURED';
update public.job_packages set tagline='30 days featured', features=array['Priority placement','Featured badge','Highlighted card','Homepage premium section','30 days featured'] where code='PREMIUM';

/* ========================== migrations/003_automation.sql ========================== */
-- Migration 003: Job/payment expiration automation (§48, §49)
-- Run in Supabase SQL Editor after 001/002.
--
-- This is an OPTIONAL belt-and-braces automation: the Next.js app already
-- expires due jobs via GET /api/cron/maintenance (Vercel Cron, vercel.json).
-- This migration makes the database self-expiring even if that endpoint is
-- unreachable, using the pg_cron extension (enable Database > Extensions >
-- pg_cron in the Supabase dashboard first).

-- Expiration function: PUBLISHED jobs past publication_end → EXPIRED (§48).
-- Records are kept (never deleted) for history/analytics (§48).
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
-- Migration 004: moderation "request changes" state (§29)
-- Run in Supabase SQL Editor (after 001-003) — adds CHANGES_REQUESTED to job_status.
alter type public.job_status add value if not exists 'CHANGES_REQUESTED';

/* ========================== migrations/005_risk_flags.sql ========================== */
-- Migration 005: Anti-scam risk flags (§26) + moderation review metadata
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
-- Migration 007: persist Midtrans transaction identifiers on payments (§6, §77, §78)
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
-- 009: Public company pages (§57) — allow reading non-blacklisted companies.
drop policy if exists "public read companies" on public.companies;
create policy "public read companies" on public.companies
  for select using (not is_blacklisted);

/* ========================== migrations/010_announcement_banners.sql ========================== */
-- 010: Announcement marquee banners — configurable running-text promos.
-- Rendered as a scrolling ticker at the very top of the public site.
-- Managed from /admin/cms/announcements. Admin CRUD uses the service role
-- (supabaseAdmin), so only a public-read RLS policy is needed (matches banners).

create table if not exists public.announcement_banners (
  id          uuid primary key default gen_random_uuid(),
  text_id     text not null,                      -- Indonesian text (ticker copy)
  text_en     text not null default '',            -- English text — blank falls back to text_id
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
-- 011 — Apply-via-website (CV upload) + Daily Worker job type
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

-- Applicant email/phone are each optional (at least one contact required)
alter table public.job_seeker_applications alter column email drop not null;
alter table public.job_seeker_applications alter column phone drop not null;

-- Reads/writes of applicant rows + CV objects happen server-side through the
-- service-role key, so lock both tables/objects down to admins. RLS is
-- enabled on the table below; no GRANT to anon/authenticated is issued.
alter table public.job_seeker_applications enable row level security;

drop policy if exists "admin read seeker applications" on public.job_seeker_applications;
create policy "admin read seeker applications" on public.job_seeker_applications
  for select to authenticated using (public.is_admin());

/* ========================== migrations/013_package_promo.sql ========================== */
-- 013: Package promo pricing — optional discount shown on package cards.
-- Admin can fill ONE of: promo_price_idr (exact discounted price, must be
-- < price_idr) or promo_percent (1-99). If both are set the explicit promo
-- price wins. Both NULL = no promo.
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
