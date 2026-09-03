import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import CmsPagesList from "./CmsPagesList";
import AdminDashboardLayout from "../../admin-shell";

export const metadata: Metadata = {
  title: "CMS Pages — Admin",
  robots: { index: false, follow: false },
};

export default async function CmsPagesPage() {
  const { data: pages, error } = await supabaseAdmin
    .from("cms_pages")
    .select("slug, title_id, title_en, body_id, body_en, is_published, updated_at, updated_by")
    .order("updated_at", { ascending: false });

  if (error) throw new Error(`CMS_PAGES_FAILED: ${error.message}`);

  return (
    <AdminDashboardLayout>
      <CmsPagesList pages={pages ?? []} />
    </AdminDashboardLayout>
  );
}