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

-- Search (§72) must also match an additional role, so the generated vector is
-- rebuilt with `extra_titles` folded in. Dropping the column also drops its
-- GIN index, which is recreated right after.
alter table public.jobs drop column if exists search_vector;
alter table public.jobs
  add column search_vector tsvector generated always as (
    to_tsvector(
      'simple',
      coalesce(title, '') || ' ' ||
      coalesce(array_to_string(extra_titles, ' '), '') || ' ' ||
      coalesce(description, '') || ' ' ||
      coalesce(company_name, '')
    )
  ) stored;

create index if not exists idx_jobs_search on public.jobs using gin(search_vector);
