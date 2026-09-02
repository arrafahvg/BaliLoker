import React from "react";
import { LayoutDashboard, ClipboardCheck, Briefcase, Package } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { jobs, packages } from "@/data/mockData";
import PageHeader from "@/components/layout/PageHeader";
import AdminStats from "@/components/admin/AdminStats";
import ReviewQueue from "@/components/admin/ReviewQueue";
import ListingsTable from "@/components/admin/ListingsTable";
import PackagesPanel from "@/components/admin/PackagesPanel";
import { cn } from "@/lib/utils";

export default function Admin() {
  const { t } = useLang();
  // Seed local CMS state from mock data: first 2 jobs = pending, rest published.
  const [list, setList] = React.useState(
    jobs.map((j, i) => ({ ...j, adminStatus: i < 2 ? "pending" : "published" }))
  );

  const stats = {
    total: list.length,
    pending: list.filter((j) => j.adminStatus === "pending").length,
    published: list.filter((j) => j.adminStatus === "published").length,
    revenue: list.filter((j) => j.adminStatus === "published").reduce((sum) => sum + packages[0].price, 0),
  };

  const [tab, setTab] = React.useState("overview");
  const tabs = [
    { id: "overview", label: t("admin_overview"), icon: LayoutDashboard },
    { id: "review", label: t("admin_review"), icon: ClipboardCheck },
    { id: "listings", label: t("admin_listings"), icon: Briefcase },
    { id: "packages", label: t("admin_packages"), icon: Package },
  ];

  const approve = (id) => setList((l) => l.map((j) => (j.id === id ? { ...j, adminStatus: "published" } : j)));
  const reject = (id) => setList((l) => l.map((j) => (j.id === id ? { ...j, adminStatus: "rejected" } : j)));
  const toggleFeature = (id) =>
    setList((l) => l.map((j) => (j.id === id ? { ...j, tier: j.tier === "normal" ? "featured" : "normal" } : j)));
  const remove = (id) => setList((l) => l.filter((j) => j.id !== id));

  const pending = list.filter((j) => j.adminStatus === "pending");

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
                <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-bold", tab === id ? "bg-white/20" : "bg-primary text-primary-foreground")}>{pending.length}</span>
              )}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <div className="space-y-6">
            <AdminStats stats={stats} />
            <div>
              <h2 className="mb-3 font-heading text-lg font-bold">{t("admin_review")}</h2>
              <ReviewQueue pending={pending} onApprove={approve} onReject={reject} />
            </div>
          </div>
        )}

        {tab === "review" && <ReviewQueue pending={pending} onApprove={approve} onReject={reject} />}

        {tab === "listings" && <ListingsTable listings={list} onToggleFeature={toggleFeature} onDelete={remove} />}

        {tab === "packages" && <PackagesPanel />}
      </div>
    </>
  );
}