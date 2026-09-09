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

  // All reads are independent — run the full batch in PARALLEL (Promise.all) so the
  // total latency is ~1 network round-trip instead of N sequential awaits (perf note §Known issues).
  const todayISO = new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
  const sinceWeek = new Date();
  sinceWeek.setDate(sinceWeek.getDate() - 7);

  const [
    jobCountRes,
    publishedRes,
    pendingReviewRes,
    viewCountRes,
    viewTodayRes,
    appCountRes,
    paidRes,
    pendingPayRes,
    refundedRes,
    paidRowsRes,
    completeRefundsRes,
    weekViewsRes,
    liveJobsRes,
  ] = await Promise.all([
    supabaseAdmin.from("jobs").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("jobs").select("id", { count: "exact", head: true }).eq("status", "PUBLISHED"),
    supabaseAdmin.from("jobs").select("id", { count: "exact", head: true }).eq("status", "PENDING_REVIEW"),
    supabaseAdmin.from("job_views").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("job_views").select("id", { count: "exact", head: true }).gte("viewed_at", todayISO),
    supabaseAdmin.from("job_seeker_applications").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("payments").select("id", { count: "exact", head: true }).eq("status", "PAID"),
    supabaseAdmin.from("payments").select("id", { count: "exact", head: true }).eq("status", "PENDING"),
    supabaseAdmin.from("refunds").select("id", { count: "exact", head: true }).eq("status", "COMPLETED"),
    // Revenue aggregates (§36)
    supabaseAdmin.from("payments").select("amount_idr").eq("status", "PAID"),
    supabaseAdmin.from("refunds").select("amount_idr").eq("status", "COMPLETED"),
    // Top 5 viewed jobs (last 7 days) — aggregate views by job in JS
    supabaseAdmin.from("job_views").select("job_id").gte("viewed_at", sinceWeek.toISOString()),
    supabaseAdmin.from("jobs").select("id", { count: "exact", head: true }).eq("status", "PUBLISHED"),
  ]);

  const { count: jobCount } = jobCountRes;
  const { count: publishedCount } = publishedRes;
  const { count: pendingReviewCount } = pendingReviewRes;
  const { count: viewCount } = viewCountRes;
  const { count: viewToday } = viewTodayRes;
  const { count: appCount } = appCountRes;
  const { count: paidCount } = paidRes;
  const { count: pendingPayCount } = pendingPayRes;
  const { count: refundedCount } = refundedRes;
  const { count: liveJobs } = liveJobsRes;

  const grossRevenue = (paidRowsRes.data ?? []).reduce((sum, p) => sum + (p.amount_idr || 0), 0);
  const refundedVolume = (completeRefundsRes.data ?? []).reduce((sum, r) => sum + (r.amount_idr || 0), 0);

  const viewCounts = new Map<string, number>();
  for (const v of weekViewsRes.data ?? []) {
    viewCounts.set(v.job_id, (viewCounts.get(v.job_id) ?? 0) + 1);
  }
  const topJobs = [...viewCounts.entries()]
    .map(([job_id, count]) => ({ job_id, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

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
