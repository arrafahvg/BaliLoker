"use client";

import { useState } from "react";
import Link from "next/link";
import { LayoutDashboard, ClipboardCheck, Briefcase, Package } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { jobs, packages, formatIDR } from "@/data/seed";
import PageHeader from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Job } from "@/types";

type AdminStatus = "pending" | "published" | "rejected";

type Row = Job & { adminStatus: AdminStatus };

export default function AdminView() {
  const { t } = useLang();
  const [list, setList] = useState<Row[]>(jobs.map((j, i) => ({ ...j, adminStatus: i < 2 ? "pending" : "published" })));
  const [tab, setTab] = useState("overview");
  const [search, setSearch] = useState("");
  const [reasonInput, setReasonInput] = useState<Record<string, string>>({});

  const pending = list.filter((j) => j.adminStatus === "pending");
  const filtered = list.filter(
    (j) => j.title.toLowerCase().includes(search.toLowerCase()) || j.company.toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    total: list.length,
    pending: pending.length,
    published: list.filter((j) => j.adminStatus === "published").length,
    revenue: list.filter((j) => j.adminStatus === "published").reduce((sum) => sum + packages[0].price, 0),
  };

  const approve = (id: string) => setList((l) => l.map((j) => (j.id === id ? { ...j, adminStatus: "published" } : j)));
  const reject = (id: string) => setList((l) => l.map((j) => (j.id === id ? { ...j, adminStatus: "rejected" } : j)));
  const toggleFeature = (id: string) =>
    setList((l) => l.map((j) => (j.id === id ? { ...j, tier: j.tier === "normal" ? "featured" : "normal" } : j)));
  const remove = (id: string) => setList((l) => l.filter((j) => j.id !== id));

  const tabs = [
    { id: "overview", label: t("admin_overview"), icon: LayoutDashboard },
    { id: "review", label: t("admin_review"), icon: ClipboardCheck },
    { id: "listings", label: t("admin_listings"), icon: Briefcase },
    { id: "packages", label: t("admin_packages"), icon: Package },
  ];

  return (
    <>
      <PageHeader title={t("admin_title")} subtitle={t("admin_welcome")} />
      <div className="container-page py-8">
        <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1 no-scrollbar">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                tab === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary"
              )}
            >
              <Icon className="h-4 w-4" /> {label}
              {id === "review" && pending.length > 0 && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                    tab === id ? "bg-white/20" : "bg-primary text-primary-foreground"
                  )}
                >
                  {pending.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <div className="space-y-6">
            <StatCards stats={stats} />
            <div>
              <h2 className="mb-3 font-heading text-lg font-bold">{t("admin_review")}</h2>
              <ReviewQueue pending={pending} onApprove={approve} onReject={reject} reasonInput={reasonInput} setReasonInput={setReasonInput} />
            </div>
          </div>
        )}

        {tab === "review" && (
          <ReviewQueue pending={pending} onApprove={approve} onReject={reject} reasonInput={reasonInput} setReasonInput={setReasonInput} />
        )}

        {tab === "listings" && (
          <div className="space-y-4">
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("admin_search")} className="max-w-sm" />
            <ListingsTable rows={filtered} onToggleFeature={toggleFeature} onDelete={remove} />
          </div>
        )}

        {tab === "packages" && <PackagesPanel />}
      </div>
    </>
  );
}

function packageKeyForTier(tier: Job["tier"]): string {
  if (tier === "premium") return "pkg_premium";
  if (tier === "featured") return "pkg_featured";
  return "pkg_basic";
}

function StatCards({ stats }: { stats: { total: number; pending: number; published: number; revenue: number } }) {
  const { t } = useLang();
  const cards = [
    { label: t("admin_stat_total"), value: String(stats.total), cls: "text-foreground" },
    { label: t("admin_stat_pending"), value: String(stats.pending), cls: "text-amber-600" },
    { label: t("admin_stat_published"), value: String(stats.published), cls: "text-emerald-600" },
    { label: t("admin_stat_revenue"), value: formatIDR(stats.revenue), cls: "text-primary" },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs text-muted-foreground">{c.label}</p>
          <p className={cn("mt-1 font-heading text-2xl font-extrabold", c.cls)}>{c.value}</p>
        </div>
      ))}
    </div>
  );
}

  function ReviewQueue({
  pending,
  onApprove,
  onReject,
  reasonInput,
  setReasonInput,
}: {
  pending: Row[];
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  reasonInput: Record<string, string>;
  setReasonInput: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}) {
  const { t } = useLang();
  if (pending.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
        {t("admin_pending_empty")}
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {pending.map((j) => (
        <div key={j.id} className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-heading text-base font-bold text-foreground">{j.title}</h3>
              <p className="text-sm text-muted-foreground">
                {j.company} · {j.category} · {j.regency}
              </p>
            </div>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-600">
              {t("admin_status_pending")}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-lg bg-secondary/50 px-3 py-2 text-xs text-muted-foreground">
            <span>
              {t("package")}: {t(packageKeyForTier(j.tier))}
            </span>
            <span>{formatIDR(packages.find((p) => p.tier === j.tier)?.price ?? packages[0].price)}</span>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Input
              value={reasonInput[j.id] || ""}
              onChange={(e) => setReasonInput((r) => ({ ...r, [j.id]: e.target.value }))}
              placeholder={t("admin_review_reason")}
              className="flex-1"
            />
            <Button size="sm" onClick={() => onApprove(j.id)} className="rounded-full">
              {t("admin_approve")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onReject(j.id)}
              disabled={!reasonInput[j.id]}
              className="rounded-full border-destructive text-destructive hover:bg-destructive/5"
            >
              {t("admin_reject")}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

function ListingsTable({
  rows,
  onToggleFeature,
  onDelete,
}: {
  rows: Row[];
  onToggleFeature: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useLang();
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      {rows.map((j, i) => (
        <div
          key={j.id}
          className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 ${i !== rows.length - 1 ? "border-b border-border" : ""}`}
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{j.title}</p>
            <p className="truncate text-xs text-muted-foreground">
              {j.company} · {j.category}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill status={j.adminStatus} />
            <Button size="sm" variant="outline" onClick={() => onToggleFeature(j.id)} className="rounded-full">
              {j.tier === "normal" ? t("admin_feature") : t("admin_unfeature")}
            </Button>
            <Button size="sm" variant="outline" asChild className="rounded-full">
              <Link href={`/jobs/${j.slug}`}>{t("admin_view")}</Link>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onDelete(j.id)} className="rounded-full text-destructive">
              {t("admin_delete")}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

function StatusPill({ status }: { status: AdminStatus }) {
  const { t } = useLang();
  const cls =
    status === "published"
      ? "bg-emerald-50 text-emerald-600"
      : status === "rejected"
        ? "bg-red-50 text-red-600"
        : "bg-amber-50 text-amber-600";
  const label =
    status === "published"
      ? t("admin_status_published")
      : status === "rejected"
        ? t("admin_status_rejected")
        : t("admin_status_pending");
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold ${cls}`}>{label}</span>;
}

function PackagesPanel() {
  const { t } = useLang();
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {packages.map((p) => (
        <div key={p.id} className="rounded-2xl border border-border bg-card p-5">
          <h3 className="font-heading text-lg font-bold text-foreground">{t(p.key)}</h3>
          <p className="mt-1 font-heading text-2xl font-extrabold text-primary">{formatIDR(p.price)}</p>
          <p className="text-xs text-muted-foreground">
            {p.durationDays} {t("per_month").replace("/", "")} · {p.featuredDays} {t("package_featured_for")}
          </p>
          <ul className="mt-3 space-y-1.5">
            {p.features.map((f) => (
              <li key={f} className="text-sm text-muted-foreground">
                • {f}
              </li>
            ))}
          </ul>
          <Button size="sm" variant="outline" className="mt-4 rounded-full">
            {t("admin_send")}
          </Button>
        </div>
      ))}
    </div>
  );
}