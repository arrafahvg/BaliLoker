import type { Metadata } from "next";
import AdminDashboardLayout from "../../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import AnnouncementsList from "./AnnouncementsList";

export const metadata: Metadata = {
  title: "CMS Announcements — BaliKerja Admin",
  robots: { index: false, follow: false },
};

/** Announcement marquee management — running-text promos at the top of the site. */
export default async function AnnouncementsPage() {
  await requireAdmin("cms");

  const { data: rows, error } = await supabaseAdmin
    .from("announcement_banners")
    .select("id, text_id, text_en, link_url, is_active, speed, style, bg_color, text_color, starts_at, ends_at, created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`ANNOUNCEMENTS_FAILED: ${error.message}`);

  const announcements = (rows ?? []).map((a) => ({
    id: a.id,
    textId: a.text_id,
    textEn: a.text_en,
    linkUrl: a.link_url,
    isActive: a.is_active,
    speed: a.speed,
    style: a.style,
    bgColor: a.bg_color ?? "",
    textColor: a.text_color ?? "",
    startsAt: a.starts_at,
    endsAt: a.ends_at,
    createdAt: a.created_at,
  }));

  return (
    <AdminDashboardLayout>
      <AnnouncementsList announcements={announcements} />
    </AdminDashboardLayout>
  );
}