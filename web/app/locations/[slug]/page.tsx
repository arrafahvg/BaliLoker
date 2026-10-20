import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicLocationBySlug, getPublishedJobsByLocation } from "@/lib/repositories/public-jobs";
import LocationView from "@/components/locations/location-view";
import JsonLd from "@/components/seo/jsonld";
import { SITE_NAME, absoluteUrl, siteUrl } from "@/lib/seo";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const loc = await getPublicLocationBySlug(slug);
  // 404 from generateMetadata so the HTTP status is real (the app shell in
  // app/loading.tsx has already been streamed by the time the page body runs).
  if (!loc) notFound();
  const title = "Lowongan Kerja di " + loc.name + " Bali Terbaru — Lamar Gratis | BaliKerja";
  const description = "Temukan lowongan kerja terbaru di " + loc.name + ", Bali. Semua lowongan ditinjau admin, lamar langsung via WhatsApp atau email. Gratis untuk pencari kerja.";
  return {
    title,
    description,
    alternates: { canonical: "/locations/" + slug },
    openGraph: { title, description, type: "website", siteName: SITE_NAME, locale: "id_ID", url: absoluteUrl(`/locations/${slug}`) },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function LocationPage({ params }: PageProps) {
  const { slug } = await params;
  const location = await getPublicLocationBySlug(slug);
  if (!location) notFound();
  const jobs = await getPublishedJobsByLocation(location);

  // The query already returns only this location's jobs, so its length IS the
  // count (the old line recounted them from the full published list).
  const activeCount = jobs.length;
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

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Beranda", item: `${siteUrl()}/` },
      { "@type": "ListItem", position: 2, name: "Lowongan di Bali", item: `${siteUrl()}/jobs` },
      { "@type": "ListItem", position: 3, name: location.name, item: absoluteUrl(`/locations/${location.slug}`) },
    ],
  };

  return (
    <>
      <JsonLd data={breadcrumbJsonLd} />
      <LocationView location={location} jobs={jobs} seo={seo} />
    </>
  );
}

