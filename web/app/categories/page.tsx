import type { Metadata } from "next";
import CategoriesView from "@/components/categories/categories-view";
import { getPublicCategories, getPublishedJobs } from "@/lib/repositories/public-jobs";

export const metadata: Metadata = {
  title: "Kategori Lowongan Kerja di Bali",
  description: "Jelajahi lowongan kerja di Bali berdasarkan kategori pekerjaan.",
  alternates: { canonical: "/categories" },
};

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const [categories, jobs] = await Promise.all([getPublicCategories(), getPublishedJobs()]);
  return <CategoriesView categories={categories} jobs={jobs} />;
}
