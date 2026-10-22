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
 * True when an event has finished, in Bali time.
 *
 * `endDateStr` is the optional multi-day bound (migration 028). An event that
 * started last week but runs until next Tuesday is NOT past, so the comparison
 * uses the last day of the run — `coalesce(end_date, event_date)` — rather than
 * the start date. Passing an empty/absent end date keeps the original
 * single-day behaviour.
 *
 * The public listings no longer split events into "upcoming" vs "past" lists —
 * every published event renders in one stream and uses this only to pick the
 * per-card status indicator ("Upcoming" / "Past"). Kept next to the other pure
 * event helpers so Client Components can call it without pulling in the
 * `server-only` repository module.
 */
export function isEventPast(dateStr: string, endDateStr?: string | null, today?: string): boolean {
  const reference = today ?? getBaliTodayString();
  // Only a real calendar date can extend the run; a malformed/garbage value is
  // ignored so the comparison silently falls back to the start date.
  const end = parseIsoDate(endDateStr);
  const lastDay = end
    ? `${end.y}-${String(end.m).padStart(2, "0")}-${String(end.d).padStart(2, "0")}`
    : String(dateStr ?? "");
  return String(lastDay) < reference;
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
 *
 * The detection itself lives in the shared `lib/rich-text-view` module so the
 * job description and the event content can never disagree about what counts
 * as rich text.
 */
export { isRichHtml } from "@/lib/rich-text-view";

/**
 * Parses a `YYYY-MM-DD` string into calendar parts without going through
 * `new Date(string)`, which would interpret it as UTC midnight and can shift the
 * printed day by one in negative-offset timezones. Returns null for anything
 * that is not a real calendar date (including JS rollover dates such as
 * 2026-02-31, where `Date.UTC` would silently become 3 March).
 */
function parseIsoDate(dateStr: string | null | undefined): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr ?? "").trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  // Reject overflow: compare the round-tripped parts against the input.
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) {
    return null;
  }
  return { y, m, d };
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
    const parts = parseIsoDate(dateStr);
    if (!parts) return dateStr;
    const date = new Date(parts.y, parts.m - 1, parts.d);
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

/**
 * Formats an event's day range, collapsing to a single date whenever the event
 * is not multi-day (migration 028).
 *
 *   no end date / equal to start -> "Senin, 12 Oktober 2026"
 *   same month                   -> "12 – 14 Oktober 2026"
 *   across months, same year     -> "28 Oktober – 2 November 2026"
 *   across years                 -> "28 Oktober 2026 – 2 Januari 2027"
 *
 * The range form is built from explicit day/month-name parts rather than from
 * `Intl.DateTimeFormat` on the end date, because en-US renders a long month
 * before the day ("October 14") which reads wrong appended after "12 – ".
 * Anything unparseable falls back to the plain start date, so a malformed
 * stored value can never produce a broken label.
 */
export function formatEventDateRange(
  startStr: string,
  endStr?: string | null,
  lang: "id" | "en" = "id"
): string {
  const start = parseIsoDate(startStr);
  const end = parseIsoDate(endStr);
  // Single-day event (no end date, or an end date equal to the start date).
  if (!start || !end || (start.y === end.y && start.m === end.m && start.d === end.d)) {
    return formatEventDate(startStr, lang);
  }

  try {
    const monthName = (m: number) => {
      const parts = new Intl.DateTimeFormat(lang === "en" ? "en-US" : "id-ID", {
        month: "long",
        timeZone: "UTC",
      }).formatToParts(new Date(Date.UTC(2020, m - 1, 15)));
      return parts.find((p) => p.type === "month")?.value ?? "";
    };

    const sameMonth = start.y === end.y && start.m === end.m;
    const sameYear = start.y === end.y;

    // Same month: the month and year are shared, so they are printed once.
    if (sameMonth) {
      return `${start.d} – ${end.d} ${monthName(end.m)} ${end.y}`;
    }
    // Across months: repeat the month on both bounds, the year only when it
    // differs (otherwise it would read "28 Oktober – 2 November 2026").
    return sameYear
      ? `${start.d} ${monthName(start.m)} – ${end.d} ${monthName(end.m)} ${end.y}`
      : `${start.d} ${monthName(start.m)} ${start.y} – ${end.d} ${monthName(end.m)} ${end.y}`;
  } catch {
    return formatEventDate(startStr, lang);
  }
}
