import React from "react";
import { TrendingUp, Clock, CheckCircle2, Wallet } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { formatIDR } from "@/data/mockData";
import { cn } from "@/lib/utils";

export default function AdminStats({ stats }) {
  const { t } = useLang();
  const items = [
    { icon: TrendingUp, label: t("admin_stat_total"), value: stats.total, tone: "primary" },
    { icon: Clock, label: t("admin_stat_pending"), value: stats.pending, tone: "amber" },
    { icon: CheckCircle2, label: t("admin_stat_published"), value: stats.published, tone: "emerald" },
    { icon: Wallet, label: t("admin_stat_revenue"), value: formatIDR(stats.revenue), tone: "violet" },
  ];
  const toneCls = {
    primary: "bg-primary/5 text-primary",
    amber: "bg-amber-100 text-amber-600",
    emerald: "bg-emerald-100 text-emerald-600",
    violet: "bg-violet-100 text-violet-600",
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(({ icon: Icon, label, value, tone }) => (
        <div key={label} className="rounded-2xl border border-border bg-card p-5">
          <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", toneCls[tone])}>
            <Icon className="h-5 w-5" />
          </span>
          <p className="mt-3 text-2xl font-bold text-foreground">{value}</p>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      ))}
    </div>
  );
}