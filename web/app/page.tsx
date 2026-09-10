import type { Metadata } from "next";
import { Suspense } from "react";
import HeroSearch from "@/components/home/hero-search";
import FeaturedJobs from "@/components/home/featured-jobs";
import LatestJobs from "@/components/home/latest-jobs";
import BrowseByLocation from "@/components/home/browse-by-location";
import BrowseByCategory from "@/components/home/browse-by-category";
import EmployerCTA from "@/components/home/employer-cta";
import TrustSection from "@/components/home/trust-section";
import HowItWorksSection from "@/components/home/how-it-works";
import PromoBanner from "@/components/home/promo-banner";
import BannerSlot from "@/components/home/banner-slot";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { getPublicCategories, getPublicLocations, getPublishedJobs } from "@/lib/repositories/public-jobs";
import { getPublicBanners } from "@/lib/repositories/public-content";

export const metadata: Metadata = {
  title: "BaliKerja — Lowongan Kerja di Bali",
  description:
    "Temukan lowongan kerja terbaru di Bali dari berbagai perusahaan. Gratis untuk pencari kerja, tanpa registrasi. Pasang lowongan mulai Rp5.000.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "BaliKerja — Lowongan Kerja di Bali",
    description: "Temukan lowongan kerja terbaru di Bali. Gratis untuk pencari kerja.",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export default async function Home() {
  const [jobs, locations, categories, banners] = await Promise.all([
    getPublishedJobs(),
    getPublicLocations(),
    getPublicCategories(),
    getPublicBanners(),
  ]);
  return (
    <>
      {/* §16 order: hero → featured → latest → location → category → cta → trust → banner → footer */}
      <BannerSlot placement="home_top" banners={banners} />
      <Suspense fallback={<LoadingSpinner />}>
        <HeroSearch locations={locations} />
      </Suspense>
      <FeaturedJobs jobs={jobs} />
      <LatestJobs jobs={jobs} />
      <BrowseByLocation locations={locations} jobs={jobs} />
      <BrowseByCategory categories={categories} jobs={jobs} />
      <BannerSlot placement="home_middle" banners={banners} />
      <HowItWorksSection />
      <EmployerCTA />
      <TrustSection />
      <BannerSlot placement="home_bottom" banners={banners} fallback={<PromoBanner />} />
    </>
  );
}
