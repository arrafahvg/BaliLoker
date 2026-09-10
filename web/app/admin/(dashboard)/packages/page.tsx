import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import PackagesList from "./PackagesList";

export const metadata: Metadata = {
  title: "Job Packages — BaliKerja Admin",
  robots: { index: false, follow: false },
};

/** Posting package pricing (spec §3, §55) — drives the payment flow. */
export default async function PackagesPage() {
  await requireAdmin("jobs");

  const { data: packages, error } = await supabaseAdmin
    .from("job_packages")
    .select("id, code, price_idr, duration_days, featured_days, tier, tagline, features, is_active, sort_order, promo_price_idr, promo_percent")
    .order("sort_order", { ascending: true })
    .order("price_idr", { ascending: true });
  if (error) throw new Error(`PACKAGES_FAILED: ${error.message}`);

  const rows = (packages ?? []).map((p) => ({
    id: p.id,
    code: p.code,
    priceIdr: p.price_idr,
    durationDays: p.duration_days,
    featuredDays: p.featured_days,
    tier: p.tier,
    tagline: p.tagline,
    features: p.features as string[],
    isActive: p.is_active,
    sortOrder: p.sort_order,
    promoPriceIdr: p.promo_price_idr ?? null,
    promoPercent: p.promo_percent ?? null,
  }));

  return (
    <AdminDashboardLayout>
      <PackagesList packages={rows} />
    </AdminDashboardLayout>
  );
}
