"use client";

import { useState } from "react";
import {
  BarChart3, Briefcase, Eye, CreditCard, TrendingUp, TrendingDown,
  Clock, Users,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import PageHeader from "@/components/layout/page-header";

type Tab = "overview" | "jobs" | "payments";

interface AnalyticsSummary {
  jobs: number;
  published: number;
  pendingReview: number;
  views: number;
  viewsToday: number;
  applications: number;
  paidPayments: number;
  pendingPayments: number;
  refunds: number;
  grossRevenue: number;
  refundedVolume: number;
  netRevenue: number;
  topJobs: { job_id: string; count: number }[];
  liveJobs: number;
}

function formatIdr(amount: number): string {
  return "Rp" + amount.toLocaleString("id-ID");
}

export default function AnalyticsDashboard({ summary }: { summary: AnalyticsSummary }) {
  const [tab, setTab] = useState<Tab>("overview");

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "jobs", label: "Jobs & Engagement" },
    { id: "payments", label: "Revenue" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        subtitle="Live platform metrics from jobs, engagement, and revenue (spec §35, §74)."
      />

      {/* Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 text-sm border-b border-border">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
              tab === t.id
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={<Briefcase className="h-5 w-5" />} label="Total Jobs" value={String(summary.jobs)} sub="" tone="primary" />
          <StatCard icon={<TrendingUp className="h-5 w-5" />} label="Live / Published" value={String(summary.liveJobs)} sub="" tone="green" />
          <StatCard icon={<Eye className="h-5 w-5" />} label="Total Views" value={String(summary.views)} sub="" tone="blue" />
          <StatCard icon={<Users className="h-5 w-5" />} label="Applications" value={String(summary.applications)} sub="" tone="amber" />
        </div>
      )}

      {tab === "jobs" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={<Clock className="h-5 w-5" />} label="Pending Review" value={String(summary.pendingReview)} sub="Jobs awaiting moderation" tone="amber" />
            <StatCard icon={<TrendingUp className="h-5 w-5" />} label="Views Today" value={String(summary.viewsToday)} sub="Since midnight" tone="blue" />
            <StatCard icon={<Users className="h-5 w-5" />} label="Applications" value={String(summary.applications)} sub="Total clicks to apply" tone="purple" />
            <StatCard icon={<Eye className="h-5 w-5" />} label="Total Views" value={String(summary.views)} sub="Lifetime" tone="green" />
          </div>

          <Card>
            <CardContent className="p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3">Top Viewed Jobs (last 7d)</h3>
              {summary.topJobs.length === 0 ? (
                <p className="text-sm text-muted-foreground">No view data yet.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="py-2 font-medium">#</th>
                      <th className="py-2 font-medium">Job ID</th>
                      <th className="py-2 font-medium">Views</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.topJobs.map((job, i) => (
                      <tr key={job.job_id} className="border-b border-border last:border-b-0">
                        <td className="py-2 text-muted-foreground">{i + 1}</td>
                        <td className="py-2 font-mono text-xs">{job.job_id.slice(0, 12)}…</td>
                        <td className="py-2 font-bold">{job.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "payments" && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={<CreditCard className="h-5 w-5" />} label="Paid Payments" value={String(summary.paidPayments)} sub="Settled transactions" tone="green" />
          <StatCard icon={<Clock className="h-5 w-5" />} label="Pending Payments" value={String(summary.pendingPayments)} sub="Awaiting settlement" tone="amber" />
          <StatCard icon={<TrendingUp className="h-5 w-5" />} label="Gross Revenue" value={formatIdr(summary.grossRevenue)} sub="All paid payments" tone="primary" />
          <StatCard icon={<TrendingDown className="h-5 w-5" />} label="Refunded" value={formatIdr(summary.refundedVolume)} sub={`${summary.refunds} refunds`} tone="red" />
          <div className="col-span-2 lg:col-span-4">
            <Card className="border-l-4 border-l-primary">
              <CardContent className="p-5">
                <div className="flex items-center justify-between text-muted-foreground text-xs font-medium uppercase tracking-wider">
                  <span>Net Revenue</span>
                  <BarChart3 className="h-5 w-5 text-primary" />
                </div>
                <div className="mt-2 text-3xl font-bold font-heading text-foreground">{formatIdr(summary.netRevenue)}</div>
                <p className="text-xs text-muted-foreground mt-1">Gross minus refunds (fees not deducted here)</p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, sub, tone }: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  tone: "primary" | "green" | "blue" | "amber" | "red" | "purple";
}) {
  const tones: Record<string, string> = {
    primary: "bg-primary/10 text-primary",
    green: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    blue: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
    amber: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    red: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
    purple: "bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300",
  };
  return (
    <Card className="border-l-4 border-l-current" style={{ borderLeftColor: undefined }}>
      <CardContent className="p-4">
        <div className={`inline-flex items-center justify-center h-9 w-9 rounded-lg mb-3 ${tones[tone]}`}>{icon}</div>
        <div className="text-2xl font-bold text-foreground">{value}</div>
        <div className="text-xs text-muted-foreground mt-1">{label}</div>
        {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
      </CardContent>
    </Card>
  );
}
