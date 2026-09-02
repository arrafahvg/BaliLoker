import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocationBySlug } from "@/data/seed";
import LocationView from "@/components/locations/location-view";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const loc = getLocationBySlug(slug);
  return {
    title: loc ? `Lowongan Kerja di ${loc.name} — BaliKerja` : "Lowongan tidak ditemukan",
    description: loc ? `Cari lowongan kerja terbaru di ${loc.name}, Bali.` : undefined,
    alternates: { canonical: `/locations/${slug}` },
  };
}

export default async function LocationPage({ params }: PageProps) {
  const { slug } = await params;
  if (!getLocationBySlug(slug)) notFound();
  return <LocationView slug={slug} />;
}