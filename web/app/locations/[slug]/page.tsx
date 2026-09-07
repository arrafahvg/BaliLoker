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
  if (!loc) return { title: "Lowongan tidak ditemukan" };
  const title = "Lowongan Kerja di " + loc.name + " Bali Terbaru — Lamar Gratis | BaliKerja";
  const description = "Temukan lowongan kerja terbaru di " + loc.name + ", Bali. Semua lowongan ditinjau admin, lamar langsung via WhatsApp atau email. Gratis untuk pencari kerja.";
  return {
    title,
    description,
    alternates: { canonical: "/locations/" + slug },
    openGraph: { title, description, type: "website" },
  };
}

export default async function LocationPage({ params }: PageProps) {
  const { slug } = await params;
  const [locations, jobs] = await Promise.all([getPublicLocations(), getPublishedJobs()]);
  const location = locations.find((item) => item.slug === slug);
  if (!location) notFound();

  const activeCount = jobs.filter((j) => j.regency === location.name || location.areas.includes(j.area)).length;
  const areasLabel = location.areas.length > 0 ? location.areas.slice(0, 5).join(", ") : location.name;
  const seo = {
    title: "Lowongan Kerja di " + location.name + ", Bali",
    paragraphs: [
      "Ada " + activeCount + " lowongan kerja aktif di " + location.name + " saat ini — dari hospitality dan F&B hingga pekerjaan kreatif dan teknologi. Semua lowongan ditinjau admin sebelum tayang dan gratis untuk dilamar, tanpa registrasi.",
      "Area populer di " + location.name + ": " + areasLabel + ". Gunakan filter untuk melihat lowongan berdasarkan kategori, tipe pekerjaan, atau gaji.",
      "Pemberi kerja di " + location.name + " memasang lowongan baru setiap hari — simpan halaman ini dan cek kembali untuk lowongan terbaru.",
    ],
    linksTitle: "Lowongan per kategori",
    links: [
      { href: "/categories/hospitality-tourism", label: "Hospitality & Tourism" },
      { href: "/categories/restaurant-fnb", label: "Restaurant & F&B" },
      { href: "/categories/it-technology", label: "IT & Technology" },
      { href: "/categories/retail", label: "Retail" },
      { href: "/categories/design-creative", label: "Design & Creative" },
    ],
  };

  return <LocationView location={location} jobs={jobs} seo={seo} />;
}
