import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { BUILTIN_TEMPLATES } from "@/lib/email/template-defaults";
import EmailTemplateEditor from "./EmailTemplateEditor";
import AdminDashboardLayout from "../../admin-shell";

export const metadata: Metadata = {
  title: "Email Templates — Admin",
  robots: { index: false, follow: false },
};

export interface EmailTemplateAdminRow {
  key: string;
  subject_id: string;
  subject_en: string;
  body_id: string;
  body_en: string;
  updated_at: string | null;
}

export default async function EmailTemplatesPage() {
  // Only keys with a built-in fallback are editable; DB rows appear on top
  // and override the built-in per column.
  const keys = Object.keys(BUILTIN_TEMPLATES);
  const { data: rows, error } = await supabaseAdmin
    .from("email_templates")
    .select("key, subject_id, subject_en, body_id, body_en, updated_at")
    .in("key", keys);

  if (error) throw new Error(`EMAIL_TEMPLATES_FAILED: ${error.message}`);

  return (
    <AdminDashboardLayout>
      <EmailTemplateEditor templates={(rows ?? []) as EmailTemplateAdminRow[]} />
    </AdminDashboardLayout>
  );
}