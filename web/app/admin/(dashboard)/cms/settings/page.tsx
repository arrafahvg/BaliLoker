import type { Metadata } from "next";
import AdminDashboardLayout from "../../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import CmsSettingsForm from "./CmsSettingsForm";

export const metadata: Metadata = {
  title: "CMS Settings — BaliKerja Admin",
  robots: { index: false, follow: false },
};

/** Site content settings (spec §54): JSONB key/value store. */
export default async function CmsSettingsPage() {
  await requireAdmin("cms");

  const { data: settings, error } = await supabaseAdmin
    .from("cms_settings")
    .select("key, value, updated_at, admins(email, full_name)")
    .order("key", { ascending: true });
  if (error) throw new Error(`CMS_SETTINGS_FAILED: ${error.message}`);

  const rows = (settings ?? []).map((s) => {
    const adminRow = Array.isArray(s.admins) ? s.admins[0] : s.admins;
    return {
      key: s.key,
      value: s.value,
      updatedAt: s.updated_at,
      updatedBy: adminRow?.full_name || adminRow?.email || "—",
    };
  });

  return (
    <AdminDashboardLayout>
      <CmsSettingsForm settings={rows} />
    </AdminDashboardLayout>
  );
}
