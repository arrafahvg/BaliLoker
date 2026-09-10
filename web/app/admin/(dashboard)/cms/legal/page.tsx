import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { LEGAL_SLUGS } from "@/lib/legal-parse";
import LegalContentEditor from "./LegalContentEditor";
import AdminDashboardLayout from "../../admin-shell";

export const metadata: Metadata = {
  title: "Legal Pages — Admin",
  robots: { index: false, follow: false },
};

export interface LegalPageRow {
  slug: string;
  title_id: string;
  title_en: string;
  body_id: string;
  body_en: string;
  is_published: boolean;
  updated_at: string | null;
}

export default async function LegalPagesPage() {
  const { data: pages, error } = await supabaseAdmin
    .from("cms_pages")
    .select("slug, title_id, title_en, body_id, body_en, is_published, updated_at")
    .in("slug", [...LEGAL_SLUGS]);

  if (error) throw new Error(`LEGAL_PAGES_FAILED: ${error.message}`);

  return (
    <AdminDashboardLayout>
      <LegalContentEditor pages={(pages ?? []) as LegalPageRow[]} />
    </AdminDashboardLayout>
  );
}