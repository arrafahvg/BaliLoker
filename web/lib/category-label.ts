import type { Category, Lang } from "@/types";

/**
 * Returns the category label for the active language.
 *
 * `job_categories.name` holds the Indonesian label and `name_en` the English one
 * (migration 029). `name_en` is optional here because seed/partial objects may
 * omit it, and it can legitimately be empty in a database that has not run 029
 * yet — in both cases we fall back to the Indonesian name rather than rendering
 * a blank filter row or a card chip with no text.
 *
 * Used by every surface that shows a category name: /categories, the job filter
 * sidebar, the hero search dropdown, browse-by-category and /categories/[slug].
 */
export function categoryLabel(category: Pick<Category, "name" | "name_en">, lang: Lang): string {
  if (lang === "en") {
    return category.name_en?.trim() || category.name;
  }
  return category.name;
}
