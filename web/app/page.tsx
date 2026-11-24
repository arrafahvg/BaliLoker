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
import TestimonialsSection from "@/components/home/testimonials-section";
import HomeArticlesSection from "@/components/home/latest-articles";
import { CandiBentarVector, RiceTerraceVector } from "@/components/home/balinese-section-vectors";
import JsonLd from "@/components/seo/jsonld";
import { getFeaturedJobs, getLatestJobs, getPublicCategories, getPublicLocations } from "@/lib/repositories/public-jobs";
import { getPublicBanners, getPublicSettings, settingString } from "@/lib/repositories/public-content";
import { getEventsForDisplay } from "@/lib/repositories/events";
import { getPublicTestimonials } from "@/lib/repositories/testimonials";
import { getPublishedArticles } from "@/lib/repositories/articles";
import { Skeleton } from "@/components/ui/label";
import { DEFAULT_KEYWORDS, SITE_NAME, absoluteUrl, siteDescriptionId, siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Loker Bali & Lowongan Kerja di Bali Terbaru | BaliKerja",
  description: siteDescriptionId(),
  keywords: DEFAULT_KEYWORDS,
  alternates: { canonical: "/" },
  openGraph: {
    title: "Loker Bali & Lowongan Kerja di Bali Terbaru | BaliKerja",
    description: siteDescriptionId(),
    type: "website",
    locale: "id_ID",
    siteName: SITE_NAME,
    url: siteUrl(),
  },
  twitter: {
    card: "summary_large_image",
    title: "Loker Bali & Lowongan Kerja di Bali Terbaru | BaliKerja",
    description: siteDescriptionId(),
  },
};

export const revalidate = 120;

/**
 * All home data is fetched here — with static ISR (revalidate = 120).
 * Pre-rendered on the server so the page loads with zero layout shift (CLS = 0)
 * and edge CDN caching gives < 100ms TTFB without worker CPU overhead.
 */
async function HomeContent() {
  const [featured, latest, locations, categories, banners, settings, events, testimonials, articlesResult] = await Promise.all([
    // The homepage shows 6 featured + 9 latest cards. Fetching exactly those
    // rows from the database instead of downloading every published job (and
    // filtering in the browser) is what keeps a cold home render inside the
    // Worker CPU budget.
    getFeaturedJobs(6),
    getLatestJobs(9),
    getPublicLocations(),
    getPublicCategories(),
    getPublicBanners(),
    getPublicSettings(),
    // One date-agnostic stream, capped at 5. The section renders a 6th
    // "Lihat Semua Acara" card as the last slide of the row.
    getEventsForDisplay(5),
    getPublicTestimonials(),
    // Editorial career guides & articles (capped at 6)
    getPublishedArticles({ limit: 6 }),
  ]);

  const articles = articlesResult.articles;

  const logo = settingString(settings, "site_logo_url", "");

  // Structured data helps Google understand the site's purpose and powers
  // sitelinks / AI answers for "lowongan kerja di Bali" and "loker Bali".
  const webSiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: ["Loker Bali", "Lowongan Kerja Bali", "Lowongan Bali", "BaliKerja"],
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

  const homeJobs = [...featured, ...latest];
  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Lowongan Kerja & Loker Bali Terbaru",
    itemListElement: homeJobs.slice(0, 15).map((j, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: absoluteUrl(`/jobs/${j.slug}`),
      name: `${j.title} di ${j.company}`,
    })),
  };

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Di mana mencari info loker Bali dan lowongan kerja Bali terbaru?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Anda dapat menemukan lowongan kerja Bali dan info loker Bali terbaru setiap hari di portal BaliKerja (bali-kerja.com), mencakup area Denpasar, Badung (Canggu, Seminyak, Kuta), Gianyar (Ubud), hingga Buleleng.",
        },
      },
      {
        "@type": "Question",
        name: "Apakah melamar lowongan kerja di BaliKerja dipungut biaya?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Tidak. Melamar pekerjaan di BaliKerja 100% gratis untuk semua pencari kerja, tanpa dipungut biaya apapun dan tanpa wajib registrasi akun. Pelamar bisa langsung menghubungi kontak resmi WhatsApp atau email perusahaan.",
        },
      },
      {
        "@type": "Question",
        name: "Lowongan apa saja yang paling banyak dicari di Bali?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Lowongan paling populer di Bali meliputi sektor hospitality & pariwisata (hotel, resort, villa), restoran & F&B (barista, chef, server), administrasi, retail & sales, hingga industri IT dan kreatif.",
        },
      },
      {
        "@type": "Question",
        name: "Bagaimana cara perusahaan memasang lowongan kerja di BaliKerja?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Perusahaan atau pemilik usaha dapat langsung memasang lowongan melalui menu Pasang Lowongan di BaliKerja dengan proses cepat dan harga terjangkau untuk menjangkau ribuan pencari kerja lokal Bali.",
        },
      },
    ],
  };

  return (
    <>
      {/* §16 order: hero → featured → latest → cta → trust → banner → footer */}
      <BannerSlot placement="home_top" banners={banners} />
      <Suspense
        fallback={
          /*
           * This skeleton must match HeroSearch's rendered height as closely as
           * possible. A height mismatch between the fallback and the real hero
           * is what produced CLS 0.143 on desktop — everything below the hero
           * shifted down when HeroSearch replaced the skeleton after hydration.
           *
           * Structure mirrors hero-search.tsx exactly:
           *   - section wrapper with same padding (pt-12 pb-10 sm:pt-16 sm:pb-14)
           *   - tagline row  → h-5
           *   - h1 block     → h-9 sm:h-11  (text-4xl sm:text-5xl)
           *   - subtitle     → h-5
           *   - search form  → h-[52px] (the pill form bar)
           *   - CV CTA card  → h-[76px] sm:h-[72px]
           *   - trust badges → h-5
           */
          <section className="relative isolate overflow-hidden bg-gradient-to-b from-[#F4FBF7]/65 via-white to-[#F4FBF7]/65" aria-hidden="true">
            <div className="container-page relative z-10 pb-10 pt-12 sm:pb-14 sm:pt-16">
              <div className="mx-auto max-w-2xl text-center">
                {/* tagline row — mirrors hero-search.tsx */}
                <div className="mb-5 flex items-center justify-center gap-3">
                  <Skeleton className="h-5 w-1 rounded-full" />
                  <Skeleton className="h-5 w-48 rounded-full" />
                </div>
                {/* h1 — text-4xl (~h-10), sm:text-5xl (~h-14) */}
                <Skeleton className="mx-auto h-10 w-3/4 rounded-lg sm:h-14" />
                {/* subtitle — text-base (~h-6) mt-4, sm:text-lg (~h-7) */}
                <Skeleton className="mx-auto mt-4 h-6 w-2/3 rounded-md sm:h-7" />
              </div>
              {/* search form — same layout/padding as hero-search form; h-11 elements match its inputs/select/button */}
              <form className="mx-auto mt-8 max-w-3xl rounded-2xl border border-border bg-card p-2 shadow-xl shadow-primary/5 lg:rounded-full lg:p-2" aria-hidden="true">
                <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
                  <div className="relative flex-1"><Skeleton className="h-11 w-full rounded-xl" /></div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
                    <Skeleton className="h-11 w-full sm:w-48 rounded-xl" />
                    <Skeleton className="h-11 w-full sm:w-48 rounded-xl" />
                  </div>
                  <Skeleton className="h-11 w-24 rounded-full" />
                </div>
              </form>
              {/* CV CTA banner — same card padding/content structure as hero-search */}
              <div className="mx-auto mt-6 max-w-3xl">
                <div className="group relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-r from-[#EAF5F0] via-[#F8F5E9] to-[#EAF5F0] p-3.5 shadow-sm sm:px-5 sm:py-4" aria-hidden="true">
                  <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary shadow-sm shadow-primary/20">
                        <Skeleton className="h-5 w-5 rounded-full" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <Skeleton className="h-5 w-12 rounded-full" /> {/* badge */}
                        </div>
                        <Skeleton className="mt-0.5 h-4 w-1/2 rounded-md" /> {/* title */}
                        <Skeleton className="mt-0.5 h-4 w-3/4 rounded-md" /> {/* description */}
                      </div>
                    </div>
                    <Skeleton className="self-start sm:self-center shrink-0 h-11 w-20 rounded-full" /> {/* button */}
                  </div>
                </div>
              </div>
              {/* trust badges — same row structure as hero-search */}
              <div className="mx-auto mt-6 flex max-w-3xl flex-col items-center justify-center gap-3 text-sm text-muted-foreground sm:flex-row sm:gap-6">
                <Skeleton className="h-5 w-28 rounded-md" />
                <Skeleton className="h-5 w-24 rounded-md" />
                <Skeleton className="h-5 w-28 rounded-md" />
              </div>
            </div>
          </section>
        }
      >
        <HeroSearch locations={locations} categories={categories}>
          <CandiBentarVector />
          <RiceTerraceVector />
        </HeroSearch>
      </Suspense>
      <FeaturedJobs jobs={featured} />
      <LatestJobs jobs={latest} />
      <BannerSlot placement="home_middle" banners={banners} />
      {/* Community Events: one horizontal swipeable row, automatically hidden
          when 0 events exist. */}
      <HomeEventsSection events={events} />
      <TestimonialsSection testimonials={testimonials} />
      <HowItWorksSection />
      <EmployerCTA />
      <TrustSection />
      <BannerSlot placement="home_bottom" banners={banners} />
      {/* Editorial articles & career tips */}
      <HomeArticlesSection articles={articles} />
      {/* §16 preserves the main order — the crawlable SEO text sits just before the footer. */}
      <SeoContentSection />
      <JsonLd data={[webSiteJsonLd, organizationJsonLd, itemListJsonLd, faqJsonLd]} />
    </>
  );
}

export default async function Home() {
  return <HomeContent />;
}

