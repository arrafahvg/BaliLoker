import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import SystemSettingsForm from "./SystemSettingsForm";

export const metadata: Metadata = {
  title: "Settings — BaliKerja Admin",
  robots: { index: false, follow: false },
};

/** Platform settings (spec §81): JSONB key/value in system_settings. */
export default async function SettingsPage() {
  await requireAdmin("settings");

  const { data: settings, error } = await supabaseAdmin
    .from("system_settings")
    .select("key, value, updated_at, admins(email, full_name)")
    .order("key", { ascending: true });
  if (error) throw new Error(`SYSTEM_SETTINGS_FAILED: ${error.message}`);

  const rows = (settings ?? []).map((s) => {
    const adminRow = Array.isArray(s.admins) ? s.admins[0] : s.admins;
    return { key: s.key, value: s.value, updatedAt: s.updated_at, updatedBy: adminRow?.full_name || adminRow?.email || "—" };
  });

  return (
    <AdminDashboardLayout>
      <SystemSettingsForm settings={rows} />
    </AdminDashboardLayout>
  );
}
