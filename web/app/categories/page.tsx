import type { Metadata } from "next";
import CategoriesView from "@/components/categories/categories-view";

export const metadata: Metadata = {
  title: "Kategori Lowongan Kerja di Bali",
  description: "Jelajahi lowongan kerja di Bali berdasarkan kategori pekerjaan.",
  alternates: { canonical: "/categories" },
};

export default function CategoriesPage() {
  return <CategoriesView />;
}