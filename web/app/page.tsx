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
import { CandiBentarVector, RiceTerraceVector } from "@/components/home/balinese-section-vectors";
import JsonLd from "@/components/seo/jsonld";
import { getFeaturedJobs, getLatestJobs, getPublicCategories, getPublicLocations } from "@/lib/repositories/public-jobs";
import { getPublicBanners, getPublicSettings, settingString } from "@/lib/repositories/public-content";
import { getEventsForDisplay } from "@/lib/repositories/events";
import { getPublicTestimonials } from "@/lib/repositories/testimonials";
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
  const [featured, latest, locations, categories, banners, settings, events, testimonials] = await Promise.all([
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
  ]);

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
          <section className="relative isolate overflow-hidden bg-gradient-to-b from-[#F4FBF7]/65 via-white to-[#F4FBF7]/65">
            <div className="container-page relative z-10 pb-10 pt-12 sm:pb-14 sm:pt-16">
              <div className="mx-auto max-w-2xl space-y-5 text-center">
                {/* tagline row */}
                <Skeleton className="mx-auto h-5 w-36 rounded-full" />
                {/* h1 */}
                <Skeleton className="mx-auto h-9 w-3/4 rounded-lg sm:h-11" />
                {/* subtitle */}
                <Skeleton className="mx-auto h-5 w-2/3 rounded-md" />
              </div>
              {/* search form bar */}
              <Skeleton className="mx-auto mt-8 h-[52px] max-w-3xl rounded-full" />
              {/* CV CTA card */}
              <Skeleton className="mx-auto mt-6 h-[76px] max-w-3xl rounded-2xl sm:h-[72px]" />
              {/* trust badges row */}
              <div className="mx-auto mt-6 flex max-w-3xl justify-center gap-6">
                <Skeleton className="h-4 w-28 rounded-md" />
                <Skeleton className="h-4 w-24 rounded-md" />
                <Skeleton className="h-4 w-28 rounded-md" />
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
      <HowItWorksSection />
      <TestimonialsSection testimonials={testimonials} />
      <EmployerCTA />
      <TrustSection />
      <BannerSlot placement="home_bottom" banners={banners} />
      {/* §16 preserves the main order — the crawlable SEO text sits just before the footer. */}
      <SeoContentSection />
      <JsonLd data={[webSiteJsonLd, organizationJsonLd, itemListJsonLd, faqJsonLd]} />
    </>
  );
}

export default async function Home() {
  return <HomeContent />;
}

