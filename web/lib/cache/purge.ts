import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Purges OpenNext cache rows that have not been touched recently.
 *
 * Covers both cache tables: `next_cache_tags` (still actively written by the
 * Supabase tag cache) and `next_cache_entries` (no longer written since the
 * incremental cache moved to R2 — kept as rollback safety, purged here so the
 * legacy rows don't linger forever). The cache key format embeds the OpenNext
 * build id, so every deploy starts a fresh key space and rows written under
 * older builds stop being read — but nothing in the cache logic deletes them.
 * Called from the daily cron maintenance endpoint. A row older than the
 * retention window can only be re-created by the next write, and deleting it
 * merely costs a cache miss (page regenerates), so cleanup can never serve
 * stale content.
 */
const RETENTION_DAYS = 7;

export async function purgeStaleCacheRows(): Promise<{
  entriesDeleted: number;
  tagsDeleted: number;
}> {
  const cutoff = new Date(
    Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  const [entries, tags] = await Promise.all([
    supabaseAdmin
      .from("next_cache_entries")
      .delete()
      .lt("updated_at", cutoff)
      .select("cache_key"),
    supabaseAdmin
      .from("next_cache_tags")
      .delete()
      .lt("updated_at", cutoff)
      .select("cache_key"),
  ]);

  if (entries.error) {
    throw new Error(`next_cache_entries purge failed: ${entries.error.message}`);
  }
  if (tags.error) {
    throw new Error(`next_cache_tags purge failed: ${tags.error.message}`);
  }

  return {
    entriesDeleted: entries.data?.length ?? 0,
    tagsDeleted: tags.data?.length ?? 0,
  };
}
