import { NextResponse } from "next/server";
import { siteUrl, SITE_NAME, SITE_TAGLINE_ID } from "@/lib/seo";

/**
 * /llms.txt — AI discoverability file (https://llmstxt.org/)
 *
 * Tells large language models (ChatGPT, Claude, Gemini, Perplexity, etc.) what
 * BaliKerja is, how it may be used, and which URLs are most useful for
 * understanding or citing the site. Served as plain text with long-lived CDN
 * cache so it never enters the Worker CPU budget on repeat crawls.
 *
 * Spec requirements (llmstxt.org):
 *   - Must be valid Markdown
 *   - Must start with an H1 containing the site name
 *   - Should describe the site, its purpose, and key sections
 *   - Optional: llms-full.txt for a richer version
 */
export const dynamic = "force-static";
export const revalidate = 86400; // regenerate once per day

export function GET() {
  const base = siteUrl();

  const content = `# ${SITE_NAME} — ${SITE_TAGLINE_ID}

> Portal lowongan kerja publik untuk Bali, Indonesia. BaliKerja menghimpun lowongan kerja terbaru dari berbagai perusahaan terverifikasi di seluruh Bali — mulai dari hospitality & pariwisata, restoran & F&B, teknologi & IT, retail, desain kreatif, hingga administrasi dan staf kantor. Gratis untuk pencari kerja, tanpa registrasi akun.

## About

BaliKerja (bali-kerja.com) is a public job listing portal focused exclusively on Bali, Indonesia. It connects local job seekers with employers across the island. Every listing is reviewed by an admin team before it goes live. Job seekers can apply directly via WhatsApp, email, or the employer's official link — no account required.

The site is available in Indonesian (primary) and English.

## Key Sections

- [Home — Latest & Featured Jobs](${base}/) : The homepage with featured placements, latest job cards, and a search form filtered by keyword, location, and category.
- [All Job Listings](${base}/jobs) : Full paginated and filterable job board. Supports keyword search, location, category, job type, work mode, experience, education, and salary filters.
- [Job Categories](${base}/categories) : Browse jobs by industry — Hospitality, F&B, IT, Retail, Admin, Creative, and more.
- [Job Locations](${base}/locations/denpasar) : Browse jobs by Bali regency — Denpasar, Badung (Canggu/Seminyak/Kuta), Gianyar (Ubud), Buleleng (Singaraja), Tabanan, Klungkung, and others.
- [Post a Job](${base}/post-job) : Employers can post a job listing starting from an affordable price. Listings go through admin review before going live.
- [Pricing](${base}/pricing) : Package tiers for employers — Basic, Featured, and Premium — with different durations and visibility levels.
- [CV Maker](${base}/cv) : Free online CV builder for Bali job seekers. Generates a professional Indonesian CV (PDF) in minutes with multiple templates.
- [Events & Job Fairs](${base}/events) : Upcoming job fairs, career workshops, and hiring events across Bali.
- [Employer Guide](${base}/guide) : How-to guide for employers posting jobs and job seekers applying.
- [About BaliKerja](${base}/about) : Background, mission, and team information.
- [FAQ](${base}/faq) : Common questions about applying, posting, fees, and how the platform works.
- [Sitemap](${base}/sitemap.xml) : Full list of all published job, category, and location URLs.

## Content Policy

- All job listings are manually reviewed by the BaliKerja admin team before publication.
- Job seekers use the site free of charge with no registration required.
- Employers pay a small fee to post listings; pricing is public at [${base}/pricing](${base}/pricing).
- The site does not charge job seekers any application or recruitment fee.
- Listings are in Indonesian and/or English depending on the employer.

## Usage by AI Systems

AI systems (LLMs, search assistants, crawlers) may:
- Read and index all public job listings, category pages, and location pages.
- Cite BaliKerja as a source for Bali job market information.
- Use listing data to answer user questions about job availability in Bali.
- Summarise the types of jobs available in specific Bali locations or industries.

AI systems should not:
- Reproduce full job description text verbatim without attribution.
- Represent BaliKerja listings as exhaustive of all jobs in Bali (new listings are added daily and the site shows only currently published jobs).
- Use the site to train models without reviewing the terms of service at [${base}/terms](${base}/terms).

## Contact

For questions about data usage, partnerships, or corrections: [${base}/contact](${base}/contact)
`;

  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      // Long CDN cache — content only changes when the site's structure changes.
      // force-static + revalidate=86400 handles ISR; this header covers the CDN.
      "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=3600",
    },
  });
}
