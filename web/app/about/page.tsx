import type { Metadata } from "next";
import AboutView from "@/components/about/about-view";

export const metadata: Metadata = {
  title: "Tentang — BaliKerja",
  description: "BaliKerja adalah marketplace lowongan kerja publik untuk Bali. Gratis untuk pencari kerja.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return <AboutView />;
}