import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import supabaseIncrementalCache from "./lib/cache/supabase-incremental-cache";
import supabaseTagCache from "./lib/cache/supabase-tag-cache";

/**
 * OpenNext Cloudflare adapter — Supabase-backed incremental cache + tag cache.
 *
 * Replaces the stock KV overrides (`kvIncrementalCache` / `kvNextTagCache`):
 * Workers KV on the free plan caps the account at 1,000 writes/day, and the
 * ISR incremental cache alone was doing ~1,720 (plus ~140 tag writes from
 * every `revalidatePath`). Reads AND writes both moved to Postgres
 * (`next_cache_entries` / `next_cache_tags`, migration 033) via the
 * service-role key — reads had to move too because a cache whose writes land
 * in Supabase but whose reads come from KV would serve stale snapshots
 * forever.
 *
 * The implementations in `lib/cache/` mirror the adapter's KV semantics
 * (same key derivation, same JSON payloads, errors swallowed into cache
 * misses) so behavior is unchanged apart from the backing store — and
 * Postgres is strongly consistent, unlike KV's 60s eventual consistency.
 * Both KV namespace bindings have been removed from wrangler.jsonc.
 *
 * In `next dev`, persistence is disabled so dev churn never touches the
 * shared Supabase project (the old KV setup kept dev writes in local
 * miniflare KV instead).
 */
export default defineCloudflareConfig({
  incrementalCache: supabaseIncrementalCache,
  tagCache: supabaseTagCache,
});

