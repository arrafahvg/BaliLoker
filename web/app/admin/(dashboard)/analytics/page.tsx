import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import AnalyticsDashboard from "./AnalyticsDashboard";

export const metadata: Metadata = {
  title: "Analytics — BaliKerja Admin",
  robots: { index: false, follow: false },
};

/** Analytics dashboard (spec §35, §74) — reads existing job_views/applications/payments. */
export default async function AnalyticsPage() {
  await requireAdmin("analytics");

  const { count: jobCount } = await supabaseAdmin.from("jobs").select("id", { count: "exact", head: true });
  const { count: publishedCount } = await supabaseAdmin.from("jobs").select("id", { count: "exact", head: true }).eq("status", "PUBLISHED");
  const { count: pendingReviewCount } = await supabaseAdmin.from("jobs").select("id", { count: "exact", head: true }).eq("status", "PENDING_REVIEW");
  const { count: viewCount } = await supabaseAdmin.from("job_views").select("id", { count: "exact", head: true });
  const { count: viewToday } = await supabaseAdmin.from("job_views").select("id", { count: "exact", head: true }).gte("viewed_at", new Date(new Date().setHours(0, 0, 0, 0)).toISOString());
  const { count: appCount } = await supabaseAdmin.from("job_applications").select("id", { count: "exact", head: true });
  const { count: paidCount } = await supabaseAdmin.from("payments").select("id", { count: "exact", head: true }).eq("status", "PAID");
  const { count: pendingPayCount } = await supabaseAdmin.from("payments").select("id", { count: "exact", head: true }).eq("status", "PENDING");
  const { count: refundedCount } = await supabaseAdmin.from("refunds").select("id", { count: "exact", head: true }).eq("status", "COMPLETED");

  // Revenue aggregates (§36)
  const { data: paidRows } = await supabaseAdmin.from("payments").select("amount_idr").eq("status", "PAID");
  const grossRevenue = (paidRows ?? []).reduce((sum, p) => sum + (p.amount_idr || 0), 0);
  const { data: completeRefunds } = await supabaseAdmin.from("refunds").select("amount_idr").eq("status", "COMPLETED");
  const refundedVolume = (completeRefunds ?? []).reduce((sum, r) => sum + (r.amount_idr || 0), 0);

  // Top 5 viewed jobs (last 7 days) — aggregate views by job in JS
  const sinceWeek = new Date();
  sinceWeek.setDate(sinceWeek.getDate() - 7);
  const { data: allViews } = await supabaseAdmin
    .from("job_views")
    .select("job_id")
    .gte("viewed_at", sinceWeek.toISOString());
  const viewCounts = new Map<string, number>();
  for (const v of allViews ?? []) {
    viewCounts.set(v.job_id, (viewCounts.get(v.job_id) ?? 0) + 1);
  }
  const topJobs = [...viewCounts.entries()]
    .map(([job_id, count]) => ({ job_id, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const { count: liveJobs } = await supabaseAdmin
    .from("jobs")
    .select("id", { count: "exact", head: true })
    .eq("status", "PUBLISHED");

  // Expose counts via name
  const summary = {
    jobs: jobCount ?? 0,
    published: publishedCount ?? 0,
    pendingReview: pendingReviewCount ?? 0,
    views: viewCount ?? 0,
    viewsToday: viewToday ?? 0,
    applications: appCount ?? 0,
    paidPayments: paidCount ?? 0,
    pendingPayments: pendingPayCount ?? 0,
    refunds: refundedCount ?? 0,
    grossRevenue,
    refundedVolume,
    netRevenue: Math.max(0, grossRevenue - refundedVolume),
    topJobs: (topJobs ?? []) as { job_id: string; count: number }[],
    liveJobs: liveJobs ?? 0,
  };

  return (
    <AdminDashboardLayout>
      <AnalyticsDashboard summary={summary} />
    </AdminDashboardLayout>
  );
}
