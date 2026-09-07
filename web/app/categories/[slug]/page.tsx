import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicCategories, getPublishedJobs } from "@/lib/repositories/public-jobs";
import CategoryView from "@/components/categories/category-view";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const cat = (await getPublicCategories()).find((item) => item.slug === slug);
  if (!cat) return { title: "Lowongan tidak ditemukan" };
  const title = "Lowongan Kerja " + cat.name + " Terbaru di Bali — Lamar Gratis | BaliKerja";
  const description = "Temukan lowongan kerja " + cat.name + " terbaru di Bali. Semua lowongan ditinjau admin, lamar langsung via WhatsApp atau email. Gratis untuk pencari kerja, tanpa registrasi.";
  return {
    title,
    description,
    alternates: { canonical: "/categories/" + slug },
    openGraph: { title, description, type: "website" },
  };
}

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const [categories, jobs] = await Promise.all([getPublicCategories(), getPublishedJobs()]);
  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();

  const activeCount = jobs.filter((j) => j.categorySlug === category.slug).length;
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

  return <CategoryView category={category} jobs={jobs} seo={seo} />;
}
