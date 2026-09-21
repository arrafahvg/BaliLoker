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
