import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/manage/"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
    // llms.txt for AI discoverability (https://llmstxt.org/)
    // Note: Next.js MetadataRoute.Robots doesn't have a native llms field,
    // so discovery relies on the well-known path /llms.txt directly.
  };
}