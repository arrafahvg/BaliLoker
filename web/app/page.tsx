import type { Metadata } from "next";
import { Suspense } from "react";
import HeroSearch from "@/components/home/hero-search";
import FeaturedJobs from "@/components/home/featured-jobs";
import LatestJobs from "@/components/home/latest-jobs";
import EmployerCTA from "@/components/home/employer-cta";
import TrustSection from "@/components/home/trust-section";
import HowItWorksSection from "@/components/home/how-it-works";
import BannerSlot from "@/components/home/banner-slot";
import SeoContentSection from "@/components/home/seo-content-section";
import HomeEventsSection from "@/components/home/upcoming-events";
import JsonLd from "@/components/seo/jsonld";
import { getPublicCategories, getPublicLocations, getPublishedJobs } from "@/lib/repositories/public-jobs";
import { getPublicBanners, getPublicSettings, settingString } from "@/lib/repositories/public-content";
import { getUpcomingEvents, getPastEvents } from "@/lib/repositories/events";
import { Skeleton } from "@/components/ui/label";
import { JobGridSkeleton } from "@/components/jobs/job-card-skeleton";
import { SITE_NAME, absoluteUrl, siteDescriptionId, siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: `${SITE_NAME} | Lowongan Kerja di Bali`,
  description: siteDescriptionId(),
  alternates: { canonical: "/" },
  openGraph: {
    title: `${SITE_NAME} | Lowongan Kerja di Bali`,
    description: siteDescriptionId(),
    type: "website",
    locale: "id_ID",
    siteName: SITE_NAME,
    url: siteUrl(),
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} | Lowongan Kerja di Bali`,
    description: siteDescriptionId(),
  },
};

export const dynamic = "force-dynamic";

/**
 * Skeleton shown while the home sections stream in. It replaces the global
 * `app/loading.tsx` boundary that used to wrap every route (see HomeContent).
 */
function HomeSkeleton() {
  return (
    <div className="container-page py-10 sm:py-12">
      <div className="mx-auto max-w-2xl space-y-3">
        <Skeleton className="h-5 w-40 rounded-full" />
        <Skeleton className="h-9 w-3/4 rounded-lg" />
        <Skeleton className="h-11 rounded-full" />
      </div>
      <JobGridSkeleton count={6} className="mt-10" />
    </div>
  );
}

/**
 * All home data is fetched here — in a child of the route — so `Home` itself
 * renders immediately and only this boundary streams.
 *
 * Why not fetch at page level: any page-level `await` suspends the page, and the
 * global `app/loading.tsx` boundary that used to absorb that streamed the shell
 * *before* the page resolved. Once the shell is on the wire the HTTP status is
 * locked, so every `notFound()` / `permanentRedirect()` (and every SSR error)
 * in the app silently became an HTTP 200. The boundary now sits below the
 * route's own render, so statuses stay correct while the skeleton still shows.
 */
async function HomeContent() {
  const [jobs, locations, categories, banners, settings, upcomingEvents, pastEvents] = await Promise.all([
    getPublishedJobs(),
    getPublicLocations(),
    getPublicCategories(),
    getPublicBanners(),
    getPublicSettings(),
    // 3 upcoming + 3 past = the 6-card combined section. The section itself
    // reveals the past half on demand, so the page only ever paints the first 3.
    getUpcomingEvents(3),
    getPastEvents(3),
  ]);

  const logo = settingString(settings, "site_logo_url", "");

  // Structured data helps Google understand the site's purpose and powers
  // sitelinks / AI answers for "lowongan kerja di Bali" and "loker Bali".
  const webSiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: "Loker Bali · BaliKerja",
    url: siteUrl(),
    description: siteDescriptionId(),
    inLanguage: ["id", "en"],
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl("/jobs")}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: siteUrl(),
    description: siteDescriptionId(),
    ...(logo ? { logo: { "@type": "ImageObject", url: logo } } : {}),
    areaServed: { "@type": "Place", name: "Bali, Indonesia" },
  };

  return (
    <>
      {/* §16 order: hero → featured → latest → cta → trust → banner → footer */}
      <BannerSlot placement="home_top" banners={banners} />
      <Suspense
        fallback={
          <div className="container-page pt-12 pb-16">
            <div className="mx-auto max-w-2xl space-y-3">
              <Skeleton className="h-5 w-40 rounded-full" />
              <Skeleton className="h-9 w-3/4 rounded-lg" />
              <Skeleton className="h-11 rounded-full" />
            </div>
          </div>
        }
      >
        <HeroSearch locations={locations} categories={categories} />
      </Suspense>
      <FeaturedJobs jobs={jobs} />
      <LatestJobs jobs={jobs} />
      <BannerSlot placement="home_middle" banners={banners} />
      {/* Community Events: upcoming first, past events revealed on demand.
          Automatically hidden when 0 events exist. */}
      <HomeEventsSection upcoming={upcomingEvents} past={pastEvents} />
      <HowItWorksSection />
      <EmployerCTA />
      <TrustSection />
      <BannerSlot placement="home_bottom" banners={banners} />
      {/* §16 preserves the main order — the crawlable SEO text sits just before the footer. */}
      <SeoContentSection />
      <JsonLd data={[webSiteJsonLd, organizationJsonLd]} />
    </>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}

