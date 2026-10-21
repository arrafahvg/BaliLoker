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
