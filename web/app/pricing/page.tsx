import type { Metadata } from "next";
import PricingView from "@/components/pricing/pricing-view";
import { getActivePackages } from "@/lib/repositories/posting";

export const metadata: Metadata = {
  title: "Paket & Harga — BaliKerja",
  description: "Pasang lowongan kerja di Bali mulai Rp5.000. Harga tranparen untuk pemberi kerja, gratis untuk pencari kerja.",
  alternates: { canonical: "/pricing" },
};

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const packages = await getActivePackages();
  return <PricingView packages={packages} />;
}
