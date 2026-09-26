/**
 * Client-safe event formatting helpers.
 *
 * Pure functions only — no Supabase client and no `server-only` guard — so both
 * Server and Client Components can format event dates. The data-access module
 * `lib/repositories/events.ts` imports `server-only` (service-role client) and
 * must never be pulled into a Client Component bundle, which is why these
 * helpers live here instead of next to the queries.
 */

/**
 * Returns today's date formatted as YYYY-MM-DD in Asia/Makassar (Bali time / WITA).
 *
 * Events are compared as plain date strings, so "today" has to be computed in
 * Bali time — otherwise an event happening today would already be listed as
 * past for visitors west of UTC.
 */
export function getBaliTodayString(): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Makassar" });
    return formatter.format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/**
 * True when an event's date is strictly before today in Bali time.
 *
 * The public listings no longer split events into "upcoming" vs "past" lists —
 * every published event renders in one stream and uses this only to pick the
 * per-card status indicator ("Upcoming" / "Past"). Kept next to the other pure
 * event helpers so Client Components can call it without pulling in the
 * `server-only` repository module.
 */
export function isEventPast(dateStr: string, today?: string): boolean {
  const reference = today ?? getBaliTodayString();
  return String(dateStr ?? "") < reference;
}

/**
 * Converts stored rich HTML into plain text for places where markup would leak
 * or be ignored: `<meta name="description">`, Open Graph and JSON-LD payloads.
 * Optionally truncates on a word boundary.
 */
export function stripHtml(html: string, maxLength = 0): string {
  const text = String(html ?? "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();

  if (!maxLength || text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).replace(/\s+\S*$/, "")}…`;
}

/**
 * True when a stored description is rich HTML produced by the admin editor.
 * Events saved before rich editing hold plain text (with newlines) and must keep
 * rendering with `whitespace-pre-line`, exactly like job descriptions.
 */
export function isRichHtml(value: string): boolean {
  return /<[a-z][\s>]/i.test(String(value ?? ""));
}

/**
 * Formats a `YYYY-MM-DD` date string for Indonesian or English display,
 * e.g. "Sabtu, 12 Oktober 2026" / "Saturday, October 12, 2026".
 *
 * The string is parsed as local calendar parts (never `new Date(string)`) so the
 * printed day can't shift by one across timezones.
 */
export function formatEventDate(dateStr: string, lang: "id" | "en" = "id"): string {
  try {
    const [year, month, day] = dateStr.split("-").map(Number);
    if (!year || !month || !day) return dateStr;
    const date = new Date(year, month - 1, day);
    return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    return dateStr;
  }
}
