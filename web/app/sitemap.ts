import type { MetadataRoute } from "next";
import {
  getPublicCategories,
  getPublicCompanySlugs,
  getPublicLocations,
  getPublishedJobs,
} from "@/lib/repositories/public-jobs";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/seo";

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
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/jobs`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/categories`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/post-job`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/pricing`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/guide`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/about`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/contact`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${base}/faq`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.2 },
  ];

  const jobRoutes: MetadataRoute.Sitemap = jobs.map((j) => ({
    url: `${base}/jobs/${j.slug}`,
    changeFrequency: "daily",
    priority: 0.8,
    ...(j.publishedAt ? { lastModified: new Date(j.publishedAt) } : {}),
  }));

  const categoryRoutes: MetadataRoute.Sitemap = categories.map((c) => ({
    url: `${base}/categories/${c.slug}`,
    changeFrequency: "weekly",
    priority: 0.5,
  }));

  const locationRoutes: MetadataRoute.Sitemap = locations.map((l) => ({
    url: `${base}/locations/${l.slug}`,
    changeFrequency: "weekly",
    priority: 0.5,
  }));

  const companyRoutes: MetadataRoute.Sitemap = companies.map((c) => ({
    url: `${base}/companies/${c.slug}`,
    changeFrequency: "weekly",
    priority: 0.4,
  }));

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
        url: `${base}/${p.slug}`,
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
    ...categoryRoutes,
    ...locationRoutes,
    ...companyRoutes,
    ...cmsRoutes,
  ];
}

