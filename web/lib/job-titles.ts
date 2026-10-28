/**
 * Multi-role job titles — ONE rule set shared by the client forms and the
 * server validation boundary.
 *
 * This module is intentionally free of `server-only` imports: the public
 * posting wizard, the admin forms and the API routes all import it, so the
 * length/duplicate/count rules can never drift apart.
 *
 * A posting has ONE primary title (`jobs.title` — the headline used for the
 * slug, the canonical URL and metadata) plus up to MAX_EXTRA_TITLES additional
 * role titles (`jobs.extra_titles`). All titles are EQUAL for seekers: cards
 * and the job detail page render them together ("Barista · Waitress") and the
 * search vector matches any of them.
 */

export const TITLE_MIN = 3;
export const TITLE_MAX = 120;
/** Maximum additional role titles stored on one posting. */
export const MAX_EXTRA_TITLES = 10;

/** True when one title (primary or extra) has a valid visible length. */
export function titleLengthOk(value: string): boolean {
  const len = String(value ?? "").trim().length;
  return len >= TITLE_MIN && len <= TITLE_MAX;
}

/**
 * Raw form/xlsx input → trimmed title strings. Accepts a string array (repeatable
 * inputs) or a delimited string (newline / semicolon / comma separated).
 */
export function splitTitles(raw: unknown): string[] {
  let list: string[];
  if (Array.isArray(raw)) list = raw.map((v) => String(v ?? ""));
  else if (typeof raw === "string") list = raw.split(/\r?\n|;|,/);
  else list = [];
  return list.map((v) => v.trim().replace(/\s+/g, " ")).filter(Boolean);
}

/**
 * Normalise the additional titles for storage: trimmed, de-duplicated
 * (case-insensitive, and never repeating the primary title) and capped at
 * MAX_EXTRA_TITLES. `invalid` reports unusable input (too long/short or too
 * many rows) so callers can reject the submission instead of silently
 * truncating what the poster typed.
 */
export function parseExtraTitles(
  raw: unknown,
  primary = "",
): { titles: string[]; invalid: boolean } {
  const cleaned = splitTitles(raw);
  const invalid = cleaned.length > MAX_EXTRA_TITLES || cleaned.some((t) => !titleLengthOk(t));

  const primaryKey = String(primary ?? "").trim().toLowerCase();
  const seen = new Set<string>();
  const titles: string[] = [];
  for (const t of cleaned) {
    const key = t.toLowerCase();
    if (key === primaryKey || seen.has(key)) continue;
    seen.add(key);
    titles.push(t);
  }
  return { titles, invalid };
}

/**
 * All titles of a posting, primary first (used by cards, detail page, search).
 * Blank rows are dropped and case-variant duplicates of the primary are removed,
 * so the display can never show the same role twice.
 */
export function allTitles(primary: string, extra?: string[] | null): string[] {
  const seen = new Set<string>();
  const titles: string[] = [];
  for (const title of splitTitles([primary, ...(Array.isArray(extra) ? extra : [])])) {
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    titles.push(title);
  }
  return titles;
}

/** Card label for a multi-title posting: "Barista · Waitress · Kitchen Crew". */
export function titlesLabel(titles: string[]): string {
  return titles.filter(Boolean).join(" · ");
}

/**
 * Every advertised title of a job, primary first — falls back to the primary
 * title for objects that predate migration 025 (or partial/seed data).
 */
export function jobTitles(job: { title: string; titles?: string[] }): string[] {
  return job.titles && job.titles.length > 0 ? job.titles : [job.title];
}
