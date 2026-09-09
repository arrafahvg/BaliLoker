import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata: Metadata = {
  title: "CMS Settings — BaliKerja Admin",
  robots: { index: false, follow: false },
};

/**
 * CMS settings moved into the unified /admin/settings page (site details,
 * listing lifecycle, pricing). Redirect here so old bookmarks still work.
 */
export default async function CmsSettingsPage() {
  await requireAdmin("cms");
  redirect("/admin/settings");
}
