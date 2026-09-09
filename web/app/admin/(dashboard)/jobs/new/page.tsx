import type { Metadata } from "next";
import AdminDashboardLayout from "../../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import NewJobForm from "./NewJobForm";

export const metadata: Metadata = {
  title: "Create Job — BaliKerja Admin",
  robots: { index: false, follow: false },
};

/**
 * Admin-only "create job" page (§ admin). Gated server-side by requireAdmin("jobs")
 * (SUPER_ADMIN / ADMIN). Unlike the public flow this inserts the job directly as
 * PUBLISHED — no payment, no moderation queue, with a full audit_logs entry.
 */
export default async function NewJobPage() {
  await requireAdmin("jobs");

  const [catRes, typeRes, locRes, pkgRes] = await Promise.all([
    supabaseAdmin.from("job_categories").select("slug, name").eq("is_active", true).order("name"),
    supabaseAdmin.from("job_types").select("name").eq("is_active", true).order("name"),
    supabaseAdmin.from("job_locations").select("slug, name, areas").eq("is_active", true).order("name"),
    supabaseAdmin.from("job_packages").select("code, price_idr, duration_days, featured_days, tier").eq("is_active", true).order("sort_order"),
  ]);

  const failed =
    (catRes.error ? "job_categories" : "") ||
    (typeRes.error ? "job_types" : "") ||
    (locRes.error ? "job_locations" : "") ||
    (pkgRes.error ? "job_packages" : "");
  if (failed) throw new Error(`ADMIN_TAXONOMY_LOAD_FAILED (${failed})`);

  return (
    <AdminDashboardLayout>
      <NewJobForm
        categories={catRes.data ?? []}
        jobTypes={(typeRes.data ?? []).map((t) => t.name)}
        locations={(locRes.data ?? []).map((l) => ({ slug: l.slug, name: l.name, areas: l.areas ?? [] }))}
        packages={(pkgRes.data ?? []).map((p) => ({
          code: p.code,
          price: p.price_idr,
          durationDays: p.duration_days,
          featuredDays: p.featured_days,
          tier: p.tier,
        }))}
      />
    </AdminDashboardLayout>
  );
}