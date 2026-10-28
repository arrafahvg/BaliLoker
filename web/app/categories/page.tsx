import type { Metadata } from "next";
import CategoriesView from "@/components/categories/categories-view";
import { getPublicCategories, getPublishedCategoryCounts } from "@/lib/repositories/public-jobs";

export const metadata: Metadata = {
  title: "Kategori Lowongan Kerja di Bali",
  description: "Jelajahi lowongan kerja di Bali berdasarkan kategori pekerjaan.",
  alternates: { canonical: "/categories" },
};

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const [categories, counts] = await Promise.all([
    getPublicCategories(),
    getPublishedCategoryCounts(),
  ]);
  return <CategoriesView categories={categories} counts={counts} />;
}
