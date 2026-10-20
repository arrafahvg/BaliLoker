import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Shared plumbing for the Supabase-backed OpenNext tag cache
 * (`supabase-tag-cache.ts`). The incremental cache moved to R2
 * (`r2IncrementalCache` in open-next.config.ts); `next_cache_entries` from
 * migration 033 is no longer written and only lingers as rollback safety
 * (the daily purge cleans it).
 *
 * Tables are created by `web/supabase/migrations/033_next_cache_supabase.sql`.
 */

/** Same fallback the adapter uses when the build id is unknown. */
export const FALLBACK_BUILD_ID = "no-build-id";

let cachedClient: SupabaseClient | null = null;

/**
 * `next dev` runs with `initOpenNextCloudflareForDev`, which would otherwise
 * send dev cache churn into the shared Supabase project. The old KV setup kept
 * dev writes in local miniflare KV, so in dev we simply run without a
 * persistent cache: reads always miss and writes are skipped.
 */
export function isCachePersistenceEnabled(): boolean {
  return process.env.NODE_ENV !== "development";
}

/**
 * Lazy service-role client for the cache tables.
 *
 * IMPORTANT: must stay lazy. The OpenNext config modules are evaluated when
 * the worker script is first imported — before the first request populates
 * `process.env` from the Cloudflare env (see the adapter's `init.js`
 * `populateProcessEnv`). A module-scope client would capture an undefined
 * Supabase URL and never recover.
 *
 * `process.env` is guaranteed at call time because the adapter copies all
 * Cloudflare vars/secrets into it, falling back to the build-time `.env.local`
 * values baked into the worker bundle (CI writes Supabase values there).
 */
export function getCacheDb(): SupabaseClient | null {
  if (!isCachePersistenceEnabled()) {
    return null;
  }
  if (cachedClient) {
    return cachedClient;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    console.error(
      "[supabase-cache] NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not available — cache persistence disabled",
    );
    return null;
  }
  cachedClient = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return cachedClient;
}

/** Current OpenNext build id — matches `process.env.OPEN_NEXT_BUILD_ID` usage in the adapter. */
export function getOpenNextBuildId(): string {
  return process.env.OPEN_NEXT_BUILD_ID ?? FALLBACK_BUILD_ID;
}

