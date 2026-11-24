export const ARTICLE_CATEGORIES = [
  "Tips Karir",
  "Info Loker Bali",
  "Panduan CV",
  "HR & Regulasi",
] as const;

export type ArticleCategory = (typeof ARTICLE_CATEGORIES)[number];

/**
 * Generates a clean URL slug from title or text.
 * Replaces spaces and non-alphanumeric characters with hyphens.
 * Prevents em-dashes or strange unicode.
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 100)
    .replace(/-$/, "");
}

/**
 * Calculates estimated reading time in minutes from plain text or HTML content.
 * Strips HTML tags, counts words, and divides by standard reading speed (~200 WPM).
 * Returns a minimum of 1 minute.
 */
export function calculateReadingTime(htmlOrText: string, wordsPerMinute = 200): number {
  if (!htmlOrText || typeof htmlOrText !== "string") {
    return 1;
  }

  // Fast tag strip for word counting (pure regex, <0.05ms)
  const plainText = htmlOrText.replace(/<[^>]*>/g, " ").trim();
  const words = plainText.split(/\s+/).filter(Boolean);
  const count = words.length;

  return Math.max(1, Math.ceil(count / wordsPerMinute));
}
