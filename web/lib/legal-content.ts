import { createClient } from "@/lib/supabase/server";
import { parseLegalSections, type LegalContent, type LegalDoc } from "@/lib/legal-parse";

export type { LegalContent };

/**
 * Load published legal content for a reserved slug (terms | privacy | faq)
 * through the anon client (respects RLS: only published rows are visible).
 * Returns null when the row is missing, unpublished, or holds invalid JSON —
 * callers then fall back to the built-in default content, so the public
 * pages never break.
 */
export async function getLegalContent(doc: LegalDoc): Promise<LegalContent | null> {
  try {
    const supabase = await createClient();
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
}