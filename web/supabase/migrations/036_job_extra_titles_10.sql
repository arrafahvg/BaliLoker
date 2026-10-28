-- ===========================================================================
-- 036 — Raise extra-titles cap from 5 to 10 (`jobs.extra_titles`)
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