import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategoryBySlug } from "@/data/seed";
import CategoryView from "@/components/categories/category-view";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const cat = getCategoryBySlug(slug);
  return {
    title: cat ? `${cat.name} — Lowongan Kerja di Bali` : "Lowongan tidak ditemukan",
    description: cat ? `Lowongan kerja ${cat.name} terbaru di Bali.` : undefined,
    alternates: { canonical: `/categories/${slug}` },
  };
}

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params;
  if (!getCategoryBySlug(slug)) notFound();
  return <CategoryView slug={slug} />;
}