-- ============================================================================
-- 034 — Skills become searchable (§72).
--
-- The `search_vector` generated column (migration 025) indexed the title, the
-- additional role titles, the description and the company name — but NOT
-- `jobs.skills`. Spec §72 requires full-text search over "Title, Company,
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
-- it with 42P17 "generation expression is not immutable") — the exact problem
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
