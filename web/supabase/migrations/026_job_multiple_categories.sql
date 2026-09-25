-- ============================================================================
-- 026: Multiple categories per job. `category_id` remains the primary/legacy
-- category; `category_slugs` stores the complete selected set.
-- ============================================================================
alter table public.jobs
  add column if not exists category_slugs text[] not null default '{}';

update public.jobs
set category_slugs = array_remove(
  array(
    (select slug from public.job_categories where id = jobs.category_id),
    'missing'
  ),
  'missing'
)
where cardinality(category_slugs) = 0;

do $$ begin
  alter table public.jobs
    add constraint jobs_category_slugs_max check (coalesce(array_length(category_slugs, 1), 0) <= 20);
exception when duplicate_object then null; end $$;

create index if not exists idx_jobs_category_slugs on public.jobs using gin (category_slugs);
