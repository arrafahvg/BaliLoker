import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import CategoriesList from "./CategoriesList";

export const metadata: Metadata = {
  title: "Job Categories — BaliKerja Admin",
  robots: { index: false, follow: false },
};

/** Category taxonomy (spec §20) powering public job filters. */
export default async function CategoriesPage() {
  await requireAdmin("jobs");

  const { data: categories, error } = await supabaseAdmin
    .from("job_categories")
    .select("id, slug, name, name_en, icon, sort_order, is_active")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw new Error(`CATEGORIES_FAILED: ${error.message}`);

  const rows = (categories ?? []).map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    nameEn: c.name_en,
    icon: c.icon,
    sortOrder: c.sort_order,
    isActive: c.is_active,
  }));

  return (
    <AdminDashboardLayout>
      <CategoriesList categories={rows} />
    </AdminDashboardLayout>
  );
}
