import type { MetadataRoute } from "next";
import {
  getPublicCategories,
  getPublicCompanySlugs,
  getPublicLocations,
  getPublishedJobs,
} from "@/lib/repositories/public-jobs";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/seo";

/**
 * Build a valid `<loc>` value.
 *
 * Percent-encodes unsafe characters (spaces, non-ASCII) and XML-escapes the
 * result. A raw `&` — e.g. from a company name like "Maya Ubud Resort & Spa" or
 * an admin-created CMS slug — makes the whole sitemap fail to parse in Google
 * Search Console ("xmlParseEntityRef: no name"), which blocks every other URL in
 * the file from being discovered.
 */
function loc(base: string, path: string): string {
  return encodeURI(`${base}${path}`)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export const dynamic = "force-dynamic";

/** Slugs that have a dedicated static route and must not re-appear from CMS pages. */
const RESERVED_CMS_SLUGS = new Set([
  "admin",
  "categories",
  "companies",
  "contact",
  "faq",
  "guide",
  "jobs",
  "locations",
  "manage",
  "not-found",
  "cv",
  "events",
  "post-job",
  "pricing",
  "privacy",
  "terms",
]);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [jobs, categories, locations, companies] = await Promise.all([
    getPublishedJobs(),
    getPublicCategories(),
    getPublicLocations(),
    getPublicCompanySlugs(),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: loc(base, "/"), changeFrequency: "daily", priority: 1 },
    { url: loc(base, "/jobs"), changeFrequency: "daily", priority: 0.9 },
    { url: loc(base, "/events"), changeFrequency: "daily", priority: 0.85 },
    { url: loc(base, "/categories"), changeFrequency: "weekly", priority: 0.6 },
    { url: loc(base, "/post-job"), changeFrequency: "monthly", priority: 0.7 },
    { url: loc(base, "/pricing"), changeFrequency: "monthly", priority: 0.6 },
    { url: loc(base, "/cv"), changeFrequency: "weekly", priority: 0.8 },
    { url: loc(base, "/guide"), changeFrequency: "monthly", priority: 0.5 },
    { url: loc(base, "/about"), changeFrequency: "monthly", priority: 0.4 },
    { url: loc(base, "/contact"), changeFrequency: "monthly", priority: 0.3 },
    { url: loc(base, "/faq"), changeFrequency: "monthly", priority: 0.3 },
    { url: loc(base, "/terms"), changeFrequency: "yearly", priority: 0.2 },
    { url: loc(base, "/privacy"), changeFrequency: "yearly", priority: 0.2 },
  ];

  const jobRoutes: MetadataRoute.Sitemap = jobs.map((j) => ({
    url: loc(base, `/jobs/${j.slug}`),
    changeFrequency: "daily",
    priority: 0.8,
    ...(j.publishedAt ? { lastModified: new Date(j.publishedAt) } : {}),
  }));

  // Only list category pages that actually have a published job.
  // /categories/[slug] 404s for an empty category (see that page), so listing
  // it here would advertise a sitemap URL that returns 404 - the twelve
  // categories added in migration 029 start empty and fill up as jobs arrive.
  const categoryRoutes: MetadataRoute.Sitemap = categories
    .filter((c) => jobs.some((j) => (j.categorySlugs ?? [j.categorySlug]).includes(c.slug)))
    .map((c) => ({
      url: loc(base, `/categories/${c.slug}`),
      changeFrequency: "weekly",
      priority: 0.5,
    }));

  const locationRoutes: MetadataRoute.Sitemap = locations.map((l) => ({
    url: loc(base, `/locations/${l.slug}`),
    changeFrequency: "weekly",
    priority: 0.5,
  }));

  const companyRoutes: MetadataRoute.Sitemap = companies.map((c) => ({
    url: loc(base, `/companies/${c.slug}`),
    changeFrequency: "weekly",
    priority: 0.4,
  }));

  // Public event pages
  let eventRoutes: MetadataRoute.Sitemap = [];
  try {
    const supabase = await createClient();
    const { data: events } = await supabase
      .from("events")
      .select("slug, updated_at")
      .eq("status", "PUBLISHED");
    eventRoutes = (events ?? [])
      .filter((e) => typeof e.slug === "string")
      .map((e) => ({
        url: loc(base, `/events/${e.slug}`),
        changeFrequency: "weekly" as const,
        priority: 0.7,
        ...(e.updated_at ? { lastModified: new Date(e.updated_at) } : {}),
      }));
  } catch {
    // Graceful fallback
  }

  // Admin-published CMS landing pages (custom slugs), excluding static routes.
  let cmsRoutes: MetadataRoute.Sitemap = [];
  try {
    const supabase = await createClient();
    const { data: pages } = await supabase
      .from("cms_pages")
      .select("slug, updated_at")
      .eq("is_published", true);
    cmsRoutes = (pages ?? [])
      .filter((p) => typeof p.slug === "string" && !RESERVED_CMS_SLUGS.has(p.slug))
      .map((p) => ({
        url: loc(base, `/${p.slug}`),
        changeFrequency: "monthly" as const,
        priority: 0.3,
        ...(p.updated_at ? { lastModified: new Date(p.updated_at) } : {}),
      }));
  } catch {
    // Never let CMS query failures take down the whole sitemap.
  }

  return [
    ...staticRoutes,
    ...jobRoutes,
    ...eventRoutes,
    ...categoryRoutes,
    ...locationRoutes,
    ...companyRoutes,
    ...cmsRoutes,
  ];
}

