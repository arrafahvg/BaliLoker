/**
 * Legal page content model (Terms, Privacy, FAQ).
 *
 * Content is stored in `cms_pages.body_id` / `body_en` as a JSON array of
 * sections: [{ "title": "...", "body": ["paragraph", ...] }, ...] — exactly
 * the shape the public renderer uses. This module is intentionally pure
 * (no server/client-only imports) so both server loaders and client editors
 * can use it.
 */

export type Section = { title: string; body: string[] };

export const LEGAL_SLUGS = ["terms", "privacy", "faq"] as const;
export type LegalDoc = (typeof LEGAL_SLUGS)[number];

/** Server-loaded DB content for one legal page (null fields → fall back to defaults). */
export type LegalContent = {
  id: Section[];
  en: Section[];
  titleId: string | null;
  titleEn: string | null;
  updatedAt: string | null;
};

/** Parse a stored JSON body into sections; returns null when invalid. */
export function parseLegalSections(raw: string | null | undefined): Section[] | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const sections: Section[] = [];
    for (const item of parsed) {
      if (typeof item !== "object" || item === null) return null;
      const { title, body } = item as { title?: unknown; body?: unknown };
      if (typeof title !== "string" || !title.trim() || !Array.isArray(body)) return null;
      const paragraphs = body.filter((p): p is string => typeof p === "string" && p.trim().length > 0);
      if (paragraphs.length === 0) return null;
      sections.push({ title: title.trim(), body: paragraphs });
    }
    return sections;
  } catch {
    return null;
  }
}

/** Serialize sections for storage. Paragraphs are trimmed; empties dropped. */
export function serializeLegalSections(sections: Section[]): string {
  return JSON.stringify(
    sections
      .map((s) => ({
        title: s.title.trim(),
        body: s.body.map((p) => p.trim()).filter((p) => p.length > 0),
      }))
      .filter((s) => s.title.length > 0 && s.body.length > 0)
  );
}