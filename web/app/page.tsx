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

export default function Home() {
  return (
    <>
      <Suspense fallback={null}>
        <HeroSearch />
      </Suspense>
      <FeaturedJobs />
      <LatestJobs />
      <BrowseByLocation />
      <BrowseByCategory />
      <EmployerCTA />
      <TrustSection />
      <PromoBanner />
    </>
  );
}
