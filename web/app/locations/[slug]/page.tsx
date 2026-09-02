import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicLocations, getPublishedJobs } from "@/lib/repositories/public-jobs";
import LocationView from "@/components/locations/location-view";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const loc = (await getPublicLocations()).find((item) => item.slug === slug);
  return {
    title: loc ? `Lowongan Kerja di ${loc.name} — BaliKerja` : "Lowongan tidak ditemukan",
    description: loc ? `Cari lowongan kerja terbaru di ${loc.name}, Bali.` : undefined,
    alternates: { canonical: `/locations/${slug}` },
  };
}

export default async function LocationPage({ params }: PageProps) {
  const { slug } = await params;
  const [locations, jobs] = await Promise.all([getPublicLocations(), getPublishedJobs()]);
  const location = locations.find((item) => item.slug === slug);
  if (!location) notFound();
  return <LocationView location={location} jobs={jobs} />;
}
