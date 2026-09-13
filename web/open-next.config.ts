import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * Default OpenNext Cloudflare adapter config.
 * R2 incremental cache is commented out until R2 is enabled on the account —
 * re-enable by adding a bucket + binding and switching cacheIncrementalCache.
 */
export default defineCloudflareConfig({
  // incrementalCache: r2IncrementalCache,
});
