import type {
  NextModeTagCache,
  NextModeTagCacheWriteInput,
} from "@opennextjs/aws/types/overrides.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCacheDb, getOpenNextBuildId } from "./supabase-cache-db";

/**
 * OpenNext "next mode" tag cache backed by Supabase (`next_cache_tags`).
 *
 * Drop-in replacement for the adapter's `kvNextTagCache` override. Mirrors
 * the KV implementation exactly — same `<buildId>/<tag>` keys, same
 * `revalidatedAt = stale` write semantics (see the adapter's D1 tag cache,
 * which stores the same shape), same per-request in-memory dedupe of tag
 * lookups, and the same swallow-errors-into-"not revalidated" failure mode.
 *
 * This namespace only existed to serve `revalidatePath` writes; those now
 * become PostgREST upserts with no free-tier write cap.
 */

type TagValue = {
  revalidatedAt: number;
  stale: number | null;
  expire: number | null;
};

const NAME = "supabase-next-mode-tag-cache";
/** Per-request in-memory tag cache key (ALS request cache), same idea as the KV override. */
const REQUEST_CACHE_KEY = "supabase-nextMode:tagItems";

class SupabaseTagCache implements NextModeTagCache {
  mode = "nextMode" as const;
  name = NAME;

  async getLastRevalidated(tags: string[]): Promise<number> {
    const db = this.getConfig();
    if (!db || tags.length === 0) {
      return 0;
    }
    try {
      const result = await this.resolveTagValues(tags, db);
      const revalidations = [...result.values()]
        .filter((v) => v != null)
        .map((v) => v!.revalidatedAt);
      return revalidations.length === 0 ? 0 : Math.max(...revalidations);
    } catch (e) {
      console.error("[supabase-tag-cache] getLastRevalidated failed", e);
      return 0;
    }
  }

  async hasBeenRevalidated(
    tags: string[],
    lastModified?: number,
  ): Promise<boolean> {
    const db = this.getConfig();
    if (!db || tags.length === 0) {
      return false;
    }
    try {
      const now = Date.now();
      const result = await this.resolveTagValues(tags, db);
      const revalidated = [...result.values()].some((v) => {
        if (v == null) {
          return false;
        }
        const { revalidatedAt, expire } = v;
        if (expire != null) {
          return expire <= now && expire > (lastModified ?? 0);
        }
        return revalidatedAt > (lastModified ?? now);
      });
      return revalidated;
    } catch (e) {
      console.error("[supabase-tag-cache] hasBeenRevalidated failed", e);
      return false;
    }
  }

  async writeTags(tags: NextModeTagCacheWriteInput[]): Promise<void> {
    const db = this.getConfig();
    if (!db || tags.length === 0) {
      return;
    }
    const nowMs = Date.now();
    try {
      const rows = tags.map((tag) => {
        const tagStr = typeof tag === "string" ? tag : tag.tag;
        // String tags and object tags both stamp revalidatedAt with `stale`
        // (defaulting to now) — identical to the adapter's KV/D1 overrides.
        const stale = typeof tag === "string" ? nowMs : (tag.stale ?? nowMs);
        const expire = typeof tag === "string" ? null : (tag.expire ?? null);
        return {
          cache_key: this.getCacheKey(tagStr),
          tag: tagStr,
          revalidated_at: new Date(stale).toISOString(),
          stale: new Date(stale).toISOString(),
          expire: expire != null ? new Date(expire).toISOString() : null,
          updated_at: new Date(nowMs).toISOString(),
        };
      });
      const { error } = await db
        .from("next_cache_tags")
        .upsert(rows, { onConflict: "cache_key" });
      if (error) {
        throw new Error(error.message);
      }
    } catch (e) {
      console.error("[supabase-tag-cache] writeTags failed", e);
    }
  }

  async isStale(tags: string[], lastModified?: number): Promise<boolean> {
    const db = this.getConfig();
    if (!db || tags.length === 0) {
      return false;
    }
    try {
      const now = Date.now();
      const result = await this.resolveTagValues(tags, db);
      const isStaleNow = [...result.values()].some((v) => {
        if (v == null) {
          return false;
        }
        const { revalidatedAt, stale: staleAt, expire } = v;
        // A tag is stale when both its stale timestamp and its revalidatedAt
        // are newer than the page — revalidatedAt > lastModified prevents a
        // stale signal from a previous ISR cycle from applying (logic copied
        // from the adapter's KV override).
        const lastModifiedOrNow = lastModified ?? now;
        const isInStaleWindow =
          staleAt != null &&
          revalidatedAt > lastModifiedOrNow &&
          lastModifiedOrNow <= staleAt;
        if (!isInStaleWindow) {
          return false;
        }
        return expire == null || expire > now;
      });
      return isStaleNow;
    } catch (e) {
      console.error("[supabase-tag-cache] isStale failed", e);
      return false;
    }
  }

  /**
   * Resolves tag values from the per-request in-memory cache, falling back to
   * a single batched Supabase query for any misses. Results are stored back
   * into the request cache so repeated calls within one request (the root
   * layout checks several tags per render) hit the database only once.
   */
  private async resolveTagValues(
    tags: string[],
    db: SupabaseClient,
  ): Promise<Map<string, TagValue | null>> {
    const result = new Map<string, TagValue | null>();
    const uncachedTags: string[] = [];
    const itemsCache = this.getItemsCache();
    for (const tag of tags) {
      if (itemsCache?.has(tag)) {
        result.set(tag, itemsCache.get(tag) ?? null);
      } else {
        uncachedTags.push(tag);
      }
    }
    if (uncachedTags.length > 0) {
      const { data, error } = await db
        .from("next_cache_tags")
        .select("cache_key, revalidated_at, stale, expire")
        .in(
          "cache_key",
          uncachedTags.map((tag) => this.getCacheKey(tag)),
        );
      if (error) {
        throw new Error(error.message);
      }
      const rowsByKey = new Map((data ?? []).map((row) => [row.cache_key, row]));
      for (const tag of uncachedTags) {
        const row = rowsByKey.get(this.getCacheKey(tag));
        const value: TagValue | null = row
          ? {
              revalidatedAt: Date.parse(row.revalidated_at) || 0,
              stale: row.stale ? Date.parse(row.stale) : null,
              expire: row.expire ? Date.parse(row.expire) : null,
            }
          : null;
        itemsCache?.set(tag, value);
        result.set(tag, value);
      }
    }
    return result;
  }

  /** `<buildId>/<tag>` — identical key format to the adapter's KV tag cache. */
  private getCacheKey(key: string): string {
    return `${getOpenNextBuildId()}/${key}`.replaceAll("//", "/");
  }

  /** Returns null when the tag cache is disabled (same gate as the KV override). */
  private getConfig(): SupabaseClient | null {
    const isDisabled = Boolean(
      (
        globalThis as {
          openNextConfig?: { dangerous?: { disableTagCache?: boolean } };
        }
      ).openNextConfig?.dangerous?.disableTagCache,
    );
    return isDisabled ? null : getCacheDb();
  }

  /** Request-scoped in-memory cache for tag values, or undefined outside ALS. */
  private getItemsCache(): Map<string, TagValue | null> | undefined {
    const store = (
      globalThis as {
        __openNextAls?: {
          getStore(): {
            requestCache: {
              getOrCreate<K, V>(key: string): Map<K, V>;
            };
          } | undefined;
        };
      }
    ).__openNextAls?.getStore();
    return store?.requestCache.getOrCreate<string, TagValue | null>(
      REQUEST_CACHE_KEY,
    );
  }
}

const supabaseTagCache = new SupabaseTagCache();

export default supabaseTagCache;
