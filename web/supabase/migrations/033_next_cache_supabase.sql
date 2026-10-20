-- ===========================================================================
-- 033 - Next.js cache moved off Workers KV into Supabase
-- ===========================================================================
-- The OpenNext Cloudflare Worker used Workers KV for two caches:
--   * NEXT_INC_CACHE_KV — ISR/data-cache entries (kvIncrementalCache override)
--   * NEXT_TAG_CACHE_KV — revalidatePath tag timestamps (kvNextTagCache override)
-- KV free tier allows only 1,000 writes/day and the incremental cache alone
-- was doing ~1,720 (plus ~140 tag writes), so every frequent write now goes
-- here instead. Custom OpenNext overrides in web/lib/cache/ read+write these
-- tables with the service-role key; the KV namespace bindings are gone from
-- wrangler.jsonc.
--
-- next_cache_entries.value holds the exact JSON payload the KV override
-- stored: { "value": <page snapshot / fetch-cache entry>, "lastModified": ms }.
-- next_cache_tags mirrors the adapter's tag format: revalidated_at = stale,
-- expire nullable, keyed by "<buildId>/<tag>". Cache keys embed the OpenNext
-- build id, so rows from old deploys go stale; the daily cron maintenance
-- endpoint purges rows not updated in 7 days (web/lib/cache/purge.ts).
--
-- Both tables are service-role only: RLS enabled with no policies, so the
-- anon/authenticated roles can never read or write them.
--
-- Idempotent: safe to re-run.
-- ===========================================================================

create table if not exists public.next_cache_entries (
  cache_key   text primary key,
  build_id    text not null,
  cache_type  text not null,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

create index if not exists next_cache_entries_build_id_idx
  on public.next_cache_entries (build_id);

create index if not exists next_cache_entries_updated_at_idx
  on public.next_cache_entries (updated_at);

create table if not exists public.next_cache_tags (
  cache_key      text primary key,
  tag            text not null,
  revalidated_at timestamptz not null,
  stale          timestamptz,
  expire         timestamptz,
  updated_at     timestamptz not null default now()
);

create index if not exists next_cache_tags_tag_idx
  on public.next_cache_tags (tag);

create index if not exists next_cache_tags_updated_at_idx
  on public.next_cache_tags (updated_at);

alter table public.next_cache_entries enable row level security;
alter table public.next_cache_tags enable row level security;
