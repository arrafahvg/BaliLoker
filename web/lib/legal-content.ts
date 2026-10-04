import { createPublicReadClient } from "@/lib/supabase/server";
import { unstable_cache } from "next/cache";
import { parseLegalSections, type LegalContent, type LegalDoc } from "@/lib/legal-parse";

export type { LegalContent };

/**
 * Load published legal content for a reserved slug (terms | privacy | faq)
 * through the anon client (respects RLS: only published rows are visible).
 * Returns null when the row is missing, unpublished, or holds invalid JSON —
 * callers then fall back to the built-in default content, so the public
 * pages never break. Cached for 600s (doc is part of the cache key).
 */
export const getLegalContent = unstable_cache(
  async (doc: LegalDoc): Promise<LegalContent | null> => {
    try {
      const supabase = createPublicReadClient();
      const { data, error } = await supabase
        .from("cms_pages")
        .select("title_id, title_en, body_id, body_en, updated_at")
        .eq("slug", doc)
        .eq("is_published", true)
        .maybeSingle();
      if (error || !data) return null;

      const id = parseLegalSections(data.body_id);
      const en = parseLegalSections(data.body_en);
      if (!id || !en) return null;

      return {
        id,
        en,
        titleId: data.title_id?.trim() || null,
        titleEn: data.title_en?.trim() || null,
        updatedAt: data.updated_at ?? null,
      };
    } catch {
      // Any failure (env, network) keeps the default content rendering.
      return null;
    }
  },
  // "doc" arg becomes part of the cache key, so each legal page gets its own entry.
  ["legal-content"],
  // No `tags`: nothing calls `revalidateTag`, and declaring tags makes OpenNext
  // run 2 extra Workers KV tag-cache reads per call that can never match.
  { revalidate: 600 }
);