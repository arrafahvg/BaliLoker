import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import LocationsList from "./LocationsList";

export const metadata: Metadata = {
  title: "Job Locations — BaliKerja Admin",
  robots: { index: false, follow: false },
};

/** Location taxonomy (spec §19): Bali regencies + sub-areas. */
export default async function LocationsPage() {
  await requireAdmin("jobs");

  const { data: locations, error } = await supabaseAdmin
    .from("job_locations")
    .select("id, slug, name, name_en, areas, sort_order, is_active")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw new Error(`LOCATIONS_FAILED: ${error.message}`);

  const rows = (locations ?? []).map((l) => ({
    id: l.id,
    slug: l.slug,
    name: l.name,
    nameEn: l.name_en,
    areas: l.areas as string[],
    sortOrder: l.sort_order,
    isActive: l.is_active,
  }));

  return (
    <AdminDashboardLayout>
      <LocationsList locations={rows} />
    </AdminDashboardLayout>
  );
}
