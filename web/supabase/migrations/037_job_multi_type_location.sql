-- ============================================================================
-- 037 — Multiple job types + multiple locations per posting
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

-- Backfill: every existing job already has one type (type_id) — make it the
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