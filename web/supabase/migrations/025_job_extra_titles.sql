-- ===========================================================================
-- 025 — Multiple role titles per job posting (`jobs.extra_titles`)
-- ===========================================================================
-- A posting keeps ONE primary title (`jobs.title` — the headline used for the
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
-- (Idempotent: skips if the constraint already exists — fresh installs get it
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
-- = 's'), so it may NOT appear inside a GENERATED column expression —
-- PostgreSQL rejects it with 42P17 "generation expression is not immutable".
-- Array element access with constant subscripts (`extra_titles[1]`) and `||`
-- ARE immutable, so the five slots are concatenated explicitly instead. The
-- jobs_extra_titles_max check above guarantees there are never more than five
-- titles (= MAX_EXTRA_TITLES), so no title is left unindexed.

-- Search (§72) must also match an additional role, so the generated vector is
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
