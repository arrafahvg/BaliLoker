import type { Metadata } from "next";
import AdminDashboardLayout from "../../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import BannersList from "./BannersList";

export const metadata: Metadata = {
  title: "CMS Banners — BaliKerja Admin",
  robots: { index: false, follow: false },
};

/** Banner management (spec §33): home/sidebar promotional slots. */
export default async function BannersPage() {
  await requireAdmin("cms");

  const { data: banners, error } = await supabaseAdmin
    .from("banners")
    .select("id, title, image_url, link_url, placement, status, starts_at, ends_at, created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`BANNERS_FAILED: ${error.message}`);

  const rows = (banners ?? []).map((b) => ({
    id: b.id,
    title: b.title,
    imageUrl: b.image_url,
    linkUrl: b.link_url,
    placement: b.placement,
    status: b.status,
    startsAt: b.starts_at,
    endsAt: b.ends_at,
    createdAt: b.created_at,
  }));

  return (
    <AdminDashboardLayout>
      <BannersList banners={rows} />
    </AdminDashboardLayout>
  );
}
