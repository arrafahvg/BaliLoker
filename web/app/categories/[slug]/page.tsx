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
  return {
    title: cat ? `${cat.name} — Lowongan Kerja di Bali` : "Lowongan tidak ditemukan",
    description: cat ? `Lowongan kerja ${cat.name} terbaru di Bali.` : undefined,
    alternates: { canonical: `/categories/${slug}` },
  };
}

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const [categories, jobs] = await Promise.all([getPublicCategories(), getPublishedJobs()]);
  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();
  return <CategoryView category={category} jobs={jobs} />;
}
