import type {
  CacheEntryType,
  CacheValue,
  IncrementalCache,
  WithLastModified,
} from "@opennextjs/aws/types/overrides.js";
import {
  computeIncrementalCacheKey,
  getBuildTimestampMs,
  getCacheDb,
} from "./supabase-cache-db";

/**
 * OpenNext incremental cache backed by Supabase (`next_cache_entries`).
 *
 * Drop-in replacement for `@opennextjs/cloudflare`'s `kvIncrementalCache`
 * override: same key derivation, same `{ value, lastModified }` payload, and
 * errors are swallowed into cache misses so a Supabase hiccup degrades
 * gracefully (page regenerates) exactly like a KV failure did.
 *
 * Writes go through PostgREST upserts on the `cache_key` primary key, so
 * there is no KV free-tier write cap (1,000/day) to worry about.
 */
class SupabaseIncrementalCache implements IncrementalCache {
  name = "supabase-incremental-cache";

  async get<CacheType extends CacheEntryType = "cache">(
    key: string,
    cacheType?: CacheType,
  ): Promise<WithLastModified<CacheValue<CacheType>> | null> {
    const db = getCacheDb();
    if (!db) {
      return null;
    }
    const cacheKey = computeIncrementalCacheKey(key, cacheType ?? "cache");
    try {
      const { data, error } = await db
        .from("next_cache_entries")
        .select("value")
        .eq("cache_key", cacheKey)
        .maybeSingle();
      if (error) {
        throw new Error(error.message);
      }
      const entry = (data?.value ??
        null) as WithLastModified<CacheValue<CacheType>> | null;
      if (!entry) {
        return null;
      }
      if ("lastModified" in entry) {
        return entry;
      }
      // Entries stored during build-time cache population carry no
      // lastModified — same handling as the adapter's KV override.
      return {
        value: entry as CacheValue<CacheType>,
        lastModified: getBuildTimestampMs(),
      };
    } catch (e) {
      console.error("[supabase-incremental-cache] failed to read entry", e);
      return null;
    }
  }

  async set<CacheType extends CacheEntryType = "cache">(
    key: string,
    value: CacheValue<CacheType>,
    cacheType?: CacheType,
  ): Promise<void> {
    const db = getCacheDb();
    if (!db) {
      return;
    }
    const cacheKey = computeIncrementalCacheKey(key, cacheType ?? "cache");
    try {
      const { error } = await db.from("next_cache_entries").upsert(
        {
          cache_key: cacheKey,
          build_id: process.env.OPEN_NEXT_BUILD_ID ?? "no-build-id",
          cache_type: cacheType ?? "cache",
          value: { value, lastModified: Date.now() },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "cache_key" },
      );
      if (error) {
        throw new Error(error.message);
      }
    } catch (e) {
      console.error("[supabase-incremental-cache] failed to write entry", e);
    }
  }

  async delete(key: string): Promise<void> {
    const db = getCacheDb();
    if (!db) {
      return;
    }
    try {
      // Only cache that gets deleted is the ISR/SSG cache (same as the KV override).
      const { error } = await db
        .from("next_cache_entries")
        .delete()
        .eq("cache_key", computeIncrementalCacheKey(key, "cache"));
      if (error) {
        throw new Error(error.message);
      }
    } catch (e) {
      console.error("[supabase-incremental-cache] failed to delete entry", e);
    }
  }
}

const supabaseIncrementalCache = new SupabaseIncrementalCache();

export default supabaseIncrementalCache;
