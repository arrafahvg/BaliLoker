import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache";
import kvNextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/kv-next-tag-cache";

/**
 * OpenNext Cloudflare adapter with KV-backed incremental cache + tag cache.
 *
 * The increment cache stores rendered page snapshots and Next data-cache
 * entries (unstable_cache / "use cache") so ISR and stale-while-revalidate
 * work across isolates. The KV namespaces must exist — created via wrangler:
 *    wrangler kv namespace create NEXT_INC_CACHE_KV
 *    wrangler kv namespace create NEXT_TAG_CACHE_KV
 *
 * R2 incremental cache (recommended for higher throughput, no 60s eventual
 * consistency penalty) is available once R2 is enabled on the account and a
 * bucket is created — replace kvIncrementalCache with r2IncrementalCache and
 * add the R2 bucket binding to wrangler.jsonc.
 */
export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  tagCache: kvNextTagCache,
});
