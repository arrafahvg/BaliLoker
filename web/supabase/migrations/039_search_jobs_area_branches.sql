-- ============================================================================
-- 039 — Nested location/area filter: also match branch (secondary) areas
-- ============================================================================
-- The /jobs location filter is being revamped to a nested accordion where a
-- user can pick regencies AND specific sub-areas across different regencies.
-- `search_jobs` previously only matched the PRIMARY `jobs.area` column, so a
-- job assigned to multiple locations (location_branches) whose secondary area
-- matched the filter was dropped. This migration extends the area predicate to
-- also inspect `location_branches[].area`.
--
-- Idempotent: safe to re-run.

drop function if exists public.search_jobs(text, text[], text[], text[], text[], text[], text[], text[], boolean, text, integer, integer);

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
  type_ids          text[],
  location_ids      text[],
  type_names        text[],
  location_names    text[],
  total_count       bigint
)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_keyword    text := nullif(btrim(coalesce(p_keyword, '')), '');
  v_locations  text[] := public.search_filter_array(p_locations);
  v_areas      text[] := public.search_filter_array(p_areas);
  v_categories text[] := public.search_filter_array(p_categories);
  v_types      text[] := public.search_filter_array(p_types);
  v_work_modes text[] := public.search_filter_array(p_work_modes);
  v_experience text[] := public.search_filter_array(p_experience);
  v_education  text[] := public.search_filter_array(p_education);
  v_sort       text := lower(coalesce(p_sort, 'recommended'));
  v_limit      int  := greatest(1, least(coalesce(p_limit, 100), 100));
  v_offset     int  := greatest(0, coalesce(p_offset, 0));
  v_tsq        tsquery;
begin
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
    j.type_ids::text[],
    j.location_ids::text[],
    coalesce((
      select array_agg(typ2.name order by typ2.sort_order)
      from unnest(j.type_ids) as tid
      left join public.job_types typ2 on typ2.id = tid
    ), array[]::text[]) as type_names,
    coalesce((
      select array_agg(loc2.name order by loc2.sort_order)
      from unnest(j.location_ids) as lid
      left join public.job_locations loc2 on loc2.id = lid
    ), array[]::text[]) as location_names,
    count(*) over () as total_count
  from public.jobs j
  left join public.job_packages  pkg on pkg.id = j.package_id
  left join public.job_categories cat on cat.id = j.category_id
  left join public.job_types      typ on typ.id = j.type_id
  left join public.job_locations  loc on loc.id = j.location_id
  where
    j.status = 'PUBLISHED'
    and (v_tsq is null or j.search_vector @@ v_tsq)
    and (
      v_locations is null
      or loc.slug = any(v_locations)
      or exists (
        select 1
        from unnest(j.location_ids) as lid
        join public.job_locations jl on jl.id = lid
        where jl.slug = any(v_locations)
      )
    )
    and (
      v_areas is null
    and (
      v_categories is null
      or j.category_slugs && v_categories
      or (
        coalesce(array_length(j.category_slugs, 1), 0) = 0
        and cat.slug = any(v_categories)
      )
    )
    and (
      v_types is null
      or typ.name = any(v_types)
      or exists (
        select 1
        from unnest(j.type_ids) as tid
        join public.job_types jt on jt.id = tid
        where jt.name = any(v_types)
      )
    )
    and (v_work_modes is null or j.work_mode = any(v_work_modes))
    and (v_experience is null or j.experience = any(v_experience))
    and (v_education is null or j.education = any(v_education))
    and (
      not coalesce(p_featured, false)
      or (j.featured_end > now() and pkg.tier in ('premium', 'featured'))
    )
  order by
    case when v_sort = 'recommended' then
      case
        when j.featured_end > now() and pkg.tier = 'premium' then 0
        when j.featured_end > now() and pkg.tier = 'featured' then 1
        else 2
      end
    end asc nulls last,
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

      or j.area = any(v_areas)
      or exists (
        select 1
        from jsonb_array_elements(coalesce(j.location_branches, '[]'::jsonb)) as b
        where b->>'area' = any(v_areas)
      )
    )
