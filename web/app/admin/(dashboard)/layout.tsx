import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/admin-auth";

/**
 * Server-side admin guard (spec §45). Verifies the active-admin row so an
 * authenticated non-admin user cannot render admin pages.
 *
 * Lives in the `(dashboard)` route group so /admin/login is NOT wrapped
 * by this guard (avoids a redirect loop).
 */
export default async function AdminDashboardGuard({
  children,
}: {
  children: ReactNode;
}) {
  const admin = await getAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  return <>{children}</>;
}
