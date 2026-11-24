import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";
import supabaseTagCache from "./lib/cache/supabase-tag-cache";

/**
 * OpenNext Cloudflare adapter — R2 incremental cache wrapped with regional cache + Supabase tag cache.
 *
 * History of the ISR/data-cache store (free-plan constraints drove each step):
 *   1. Workers KV (`kvIncrementalCache`) — hit the free-tier cap of 1,000
 *      writes/day (the ISR cache alone did ~1,720) → migrated to Supabase
 *      (`next_cache_entries`, migration 033).
 *   2. Supabase — worked, but every cache read is an HTTP round-trip + JSON
 *      envelope parse, adding CPU to page renders that were already borderline
 *      on the free plan's CPU budget (intermittent Error 1102, a pre-existing
 *      condition documented 2026-09-22; reproduced as `exceededCpu` on GET /
 *      right after an admin edit invalidated the home page).
 *   3. Now: the adapter's native `r2IncrementalCache` — R2 is a binding, so
 *      I/O wait is off the CPU budget and reads cost KV-era CPU (≈ zero), with
 *      the same `incremental-cache/<buildId>/<sha256>.<type>` key format,
 *      strong consistency (no 60s KV lag) and a generous free tier.
 *   4. Wrapped with `withRegionalCache(..., { mode: "long-lived" })` so repeat
 *      edge requests within a data center avoid extra R2 round-trip reads.
 *
 * The tag cache stays on Supabase (`next_cache_tags`): rows are tiny, reads
 * are batched and request-memoized in `lib/cache/supabase-tag-cache.ts`, and
 * they only exist for `revalidatePath` bookkeeping. `next_cache_entries`
 * (migration 033) is no longer written — kept as rollback safety and cleaned
 * by the daily purge in `lib/cache/purge.ts`.
 *
 * In `next dev`, tag-cache persistence is disabled so dev churn never touches
 * the shared Supabase project.
 */
export default defineCloudflareConfig({
  incrementalCache: withRegionalCache(r2IncrementalCache, { mode: "long-lived" }),
  tagCache: supabaseTagCache,
});


