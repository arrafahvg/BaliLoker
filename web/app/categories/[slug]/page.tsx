import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicCategories, getPublishedJobs } from "@/lib/repositories/public-jobs";
import CategoryView from "@/components/categories/category-view";
import JsonLd from "@/components/seo/jsonld";
import { SITE_NAME, absoluteUrl, siteUrl } from "@/lib/seo";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const cat = (await getPublicCategories()).find((item) => item.slug === slug);
  // 404 from generateMetadata so the HTTP status is real (the app shell in
  // app/loading.tsx has already been streamed by the time the page body runs).
  if (!cat) notFound();
  const title = "Lowongan Kerja " + cat.name + " Terbaru di Bali — Lamar Gratis | BaliKerja";
  const description = "Temukan lowongan kerja " + cat.name + " terbaru di Bali. Semua lowongan ditinjau admin, lamar langsung via WhatsApp atau email. Gratis untuk pencari kerja, tanpa registrasi.";
  return {
    title,
    description,
    alternates: { canonical: "/categories/" + slug },
    openGraph: { title, description, type: "website", siteName: SITE_NAME, locale: "id_ID", url: absoluteUrl(`/categories/${slug}`) },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const [categories, jobs] = await Promise.all([getPublicCategories(), getPublishedJobs()]);
  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();

  const activeCount = jobs.filter((j) => (j.categorySlugs ?? [j.categorySlug]).includes(category.slug)).length;
  const seo = {
    title: "Lowongan Kerja " + category.name + " di Bali",
    paragraphs: [
      "Ada " + activeCount + " lowongan kerja " + category.name + " aktif di Bali saat ini. Semua lowongan ditinjau admin sebelum tayang, dan Anda bisa melamar langsung melalui WhatsApp atau email — 100% gratis, tanpa registrasi.",
      "Lowongan " + category.name + " tersedia di berbagai area seperti Badung (Canggu, Seminyak, Kuta), Denpasar, Gianyar (Ubud), dan daerah lainnya. Gunakan filter untuk mempersempit berdasarkan lokasi, tipe pekerjaan, rentang gaji, dan tingkat pengalaman.",
      "Tips melamar: siapkan pesan lamaran singkat yang profesional dan sebutkan pengalaman relevan Anda sebelum menghubungi pemberi kerja.",
    ],
    linksTitle: "Lowongan per lokasi",
    links: [
      { href: "/locations/badung", label: "Lowongan di Badung" },
      { href: "/locations/denpasar", label: "Lowongan di Denpasar" },
      { href: "/locations/gianyar", label: "Lowongan di Gianyar" },
      { href: "/locations/buleleng", label: "Lowongan di Buleleng" },
    ],
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Beranda", item: `${siteUrl()}/` },
      { "@type": "ListItem", position: 2, name: "Kategori Lowongan", item: `${siteUrl()}/categories` },
      { "@type": "ListItem", position: 3, name: category.name, item: absoluteUrl(`/categories/${category.slug}`) },
    ],
  };

  return (
    <>
      <JsonLd data={breadcrumbJsonLd} />
      <CategoryView category={category} jobs={jobs} seo={seo} />
    </>
  );
}

