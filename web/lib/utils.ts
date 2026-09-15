import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Canonical URL slug for a company (§57).
 *
 * Lowercased, `&` spelled out as "and" and every other non-alphanumeric
 * character collapsed into single dashes. Keeping slugs free of `&`, `(`,
 * `,` and repeated dashes matters because slugs are emitted into the XML
 * sitemap (a raw `&` is invalid XML) and into canonical/Open Graph URLs.
 *
 * Example: "Maya Ubud Resort & Spa" → "maya-ubud-resort-and-spa".
 */
export function companySlug(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Legacy company slug shape (lowercased name, `&`/punctuation preserved, spaces
 * → dashes). Still accepted on `/companies/[slug]` so URLs Google already
 * indexed keep resolving instead of becoming 404s.
 */
export function legacyCompanySlug(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, "-");
}

/** URL-decode a raw route param without throwing on malformed escape sequences. */
export function decodeSlugParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Human "posted … ago" label with hour granularity (owner request 2026-09-10).
 * Uses the job's publishedAt timestamp; falls back to publishedDaysAgo.
 */
export function formatPostedTime(publishedAt: string | undefined, publishedDaysAgo: number, lang: "id" | "en" = "id"): string {
  let hoursAgo: number | undefined;
  const t = publishedAt ? new Date(publishedAt).getTime() : NaN;
  if (!isNaN(t)) {
    hoursAgo = (Date.now() - t) / 3600000;
  }
  if (hoursAgo === undefined || !Number.isFinite(hoursAgo)) {
    hoursAgo = Math.max(0, Number(publishedDaysAgo) || 0) * 24;
  }

  if (hoursAgo < 1) {
    return lang === "id" ? "Kurang dari 1 jam lalu" : "Less than 1 hour ago";
  }
  if (hoursAgo < 24) {
    const h = Math.floor(hoursAgo);
    return lang === "id" ? `${h} jam yang lalu` : `${h} hour${h > 1 ? "s" : ""} ago`;
  }
  const d = Math.floor(hoursAgo / 24);
  return lang === "id" ? `${d} hari lalu` : `${d} day${d > 1 ? "s" : ""} ago`;
}