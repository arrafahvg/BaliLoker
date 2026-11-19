/**
 * Central SEO helpers for BaliKerja.
 *
 * Every absolute URL is derived from NEXT_PUBLIC_SITE_URL so canonical links,
 * the sitemap, robots file, Open Graph tags and JSON-LD always point at the
 * live public domain. Set NEXT_PUBLIC_SITE_URL=https://bali-kerja.com in the
 * Vercel environment (Production) once the custom domain is attached — the
 * code then reports that domain everywhere automatically. For local use it
 * falls back to http://localhost:3000.
 */

export const SITE_NAME = "BaliKerja";
export const SITE_TAGLINE_ID = "Lowongan Kerja di Bali";
export const SITE_TAGLINE_EN = "Jobs in Bali";

/** Region this job portal serves. Used in structured data & copy. */
export const SITE_REGION = "Bali, Indonesia";

/** Default high-intent SEO keywords for search engines. */
export const DEFAULT_KEYWORDS = [
  "loker bali",
  "lowongan bali",
  "lowongan kerja bali",
  "lowongan kerja di bali",
  "loker bali terbaru",
  "loker denpasar",
  "loker badung",
  "loker gianyar",
  "loker ubud",
  "kerja di bali",
  "info loker bali",
  "balikerja",
];

/** Strip any trailing slashes so URL joins are clean. */
export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

/** Build an absolute URL for a route, e.g. absoluteUrl("/jobs/barista-bali"). */
export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Primary Indonesian meta description (the main market / search language). */
export function siteDescriptionId(): string {
  return (
    "Info loker Bali dan lowongan kerja Bali terbaru hari ini. " +
    "Temukan lowongan kerja di Denpasar, Badung, Gianyar & seluruh Bali. " +
    "Gratis untuk pencari kerja, lamar langsung via WhatsApp & email tanpa ribet."
  );
}

/** English fallback meta description. */
export function siteDescriptionEn(): string {
    return (
    "Find the latest job vacancies in Bali across hospitality, F&B, IT, retail " +
    "and more. Free for job seekers, no registration required. Post a job from a cheap price."
  );
}

/**
 * Clean a rich-text / CDATA description into a short, schema-safe plain string.
 * Strips HTML and collapses whitespace so structured data stays valid JSON.
 */
export function plainText(input: string, max = 160): string {
  if (!input) return "";
  const text = input
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
