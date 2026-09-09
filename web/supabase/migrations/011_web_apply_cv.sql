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

-- Reads/writes of applicant rows + CV objects happen server-side through the
-- service-role key, so lock both tables/objects down to admins. RLS is
-- enabled on the table below; no GRANT to anon/authenticated is issued.
alter table public.job_seeker_applications enable row level security;

drop policy if exists "admin read seeker applications" on public.job_seeker_applications;
create policy "admin read seeker applications" on public.job_seeker_applications
  for select to authenticated using (public.is_admin());
