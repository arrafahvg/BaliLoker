import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import AdminsList from "./AdminsList";

export const metadata: Metadata = {
  title: "Admin Users — BaliKerja Admin",
  robots: { index: false, follow: false },
};

/** Admin user management (spec §45) — SUPER_ADMIN only. */
export default async function AdminsPage() {
  const me = await requireAdmin("admins");

  const { data: admins, error } = await supabaseAdmin
    .from("admins")
    .select("id, email, full_name, role, is_active, created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`ADMINS_FAILED: ${error.message}`);

  const rows = (admins ?? []).map((a) => ({
    id: a.id, email: a.email, fullName: a.full_name, role: a.role,
    isActive: a.is_active, createdAt: a.created_at,
  }));

  return (
    <AdminDashboardLayout>
      <AdminsList admins={rows} currentAdminId={me.id} />
    </AdminDashboardLayout>
  );
}
