import type { Metadata } from "next";
import { Suspense } from "react";
import HeroSearch from "@/components/home/hero-search";
import FeaturedJobs from "@/components/home/featured-jobs";
import LatestJobs from "@/components/home/latest-jobs";
import BrowseByLocation from "@/components/home/browse-by-location";
import BrowseByCategory from "@/components/home/browse-by-category";
import EmployerCTA from "@/components/home/employer-cta";
import TrustSection from "@/components/home/trust-section";
import PromoBanner from "@/components/home/promo-banner";
import { getPublicCategories, getPublicLocations, getPublishedJobs } from "@/lib/repositories/public-jobs";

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
  const [jobs, locations, categories] = await Promise.all([getPublishedJobs(), getPublicLocations(), getPublicCategories()]);
  return (
    <>
      <Suspense fallback={null}>
        <HeroSearch locations={locations} />
      </Suspense>
      <FeaturedJobs jobs={jobs} />
      <LatestJobs jobs={jobs} />
      <BrowseByLocation locations={locations} jobs={jobs} />
      <BrowseByCategory categories={categories} jobs={jobs} />
      <EmployerCTA />
      <TrustSection />
      <PromoBanner />
    </>
  );
}
