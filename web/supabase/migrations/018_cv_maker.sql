-- ===========================================================================
-- 018 — BaliKerja CV Maker (pay-per-CV, no login)
-- ===========================================================================
-- Spec: docs/BALI_KERJA_CV_MAKER_SPEC.md
--
-- Design rules honoured here:
--   * No job-seeker accounts. Identity = a private token, exactly like
--     jobs.management_token (§14 pattern).
--   * No subscriptions. One row in cv_documents = one potential purchase.
--   * Pricing is DB-driven, never hard-coded (§54). cv_products mirrors
--     job_packages so the same promo/price resolution code applies.
--   * Money stays in ONE table. `payments` gains a `purpose` discriminator
--     instead of a parallel cv_payments table, so the existing webhook,
--     refund, reconciliation and revenue-dashboard code keeps working and
--     cannot silently diverge into a second money path (§5–6, §77).
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- CV products (§3/§54 pattern — price + optional promo, CMS-editable later)
-- ---------------------------------------------------------------------------
create table if not exists public.cv_products (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,          -- CV_EXPORT
  price_idr       integer not null check (price_idr >= 0),
  tagline         text not null default '',
  features        text[] not null default '{}',
  is_active       boolean not null default true,
  sort_order      integer not null default 0,
  -- Same promo semantics as job_packages (migration 013): fill ONE of these.
  -- promo_price_idr wins when both are set; NULL = no promo.
  promo_price_idr integer check (promo_price_idr is null or (promo_price_idr >= 0 and promo_price_idr < price_idr)),
  promo_percent   integer check (promo_percent   is null or (promo_percent   > 0 and promo_percent   < 100)),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.cv_products enable row level security;

drop policy if exists "admin read cv products" on public.cv_products;
create policy "admin read cv products" on public.cv_products
  for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- CV documents — one row per CV, reached through its private token URL.
-- `data` is the small structured resume JSON (the single source of truth for
-- both the on-screen preview and the printed PDF). No generated file is stored:
-- the PDF is re-rendered on demand, which keeps storage flat (§53).
-- `contact_email` is OPTIONAL and exists only to re-send the private link.
-- ---------------------------------------------------------------------------
create table if not exists public.cv_documents (
  id              uuid primary key default gen_random_uuid(),
  private_token   text not null unique default encode(gen_random_bytes(24), 'hex'),
  status          text not null default 'DRAFT' check (status in ('DRAFT','SAVED','PURCHASED')),
  data            jsonb not null,
  -- Denormalised copies for admin listing / analytics (kept in sync on save).
  template_code   text not null default 'classic',
  lang            text not null default 'id' check (lang in ('id','en')),
  accent_color    text not null default '#0f766e',
  contact_email   text,
  export_count    integer not null default 0,
  last_export_at  timestamptz,
  purchased_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- Drafts expire so abandoned rows cannot accumulate forever (§48 spirit).
  expires_at      timestamptz not null default (now() + interval '90 days')
);

create index if not exists idx_cv_documents_token   on public.cv_documents(private_token);
create index if not exists idx_cv_documents_status  on public.cv_documents(status, updated_at);
create index if not exists idx_cv_documents_expires on public.cv_documents(expires_at);

alter table public.cv_documents enable row level security;

-- Reads/writes happen server-side through the service-role key, so lock the
-- table down to admins only (same posture as job_seeker_applications, 011).
drop policy if exists "admin read cv documents" on public.cv_documents;
create policy "admin read cv documents" on public.cv_documents
  for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Payments: generalise to support a second product without forking money code.
-- NOTE: `updated_at` is maintained by application code throughout this schema
-- (schema.sql defines no updated_at triggers), so cv_documents follows the same
-- convention — lib/cv/repository.ts writes it on every save.
-- ---------------------------------------------------------------------------
alter table public.payments
  add column if not exists purpose        text not null default 'job_post',
  add column if not exists cv_document_id uuid references public.cv_documents(id) on delete set null;

-- CV purchases have no submission, so the FK can no longer be mandatory.
alter table public.payments alter column submission_id drop not null;

alter table public.payments drop constraint if exists payments_purpose_valid;
alter table public.payments add constraint payments_purpose_valid
  check (purpose in ('job_post','cv_export'));

-- Exactly one product target per payment — a paid row must always be traceable
-- to the thing the customer bought (§77 reconciliation).
alter table public.payments drop constraint if exists payments_exactly_one_target;
alter table public.payments add constraint payments_exactly_one_target check (
  (submission_id is not null and cv_document_id is null)
  or (submission_id is null and cv_document_id is not null)
);

create index if not exists idx_payments_cv_document on public.payments(cv_document_id);

-- ---------------------------------------------------------------------------
-- Seed: single price point (Rp5.000), no promo on launch.
-- CMS-editable later via /admin (Phase 2).
-- ---------------------------------------------------------------------------
insert into public.cv_products (code, price_idr, tagline, features, sort_order) values
  ('CV_EXPORT', 5000, 'CV profesional siap unduh',
   array['3 template ATS-friendly', 'Pratinjau langsung saat menulis', 'Bahasa Indonesia & Inggris', 'Unduh PDF tanpa watermark'],
   1)
on conflict (code) do nothing;