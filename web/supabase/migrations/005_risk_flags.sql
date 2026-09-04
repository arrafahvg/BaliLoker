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
