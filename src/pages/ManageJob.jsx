import React from "react";
import { useParams, Link } from "react-router-dom";
import {
  CheckCircle2, Clock, AlertCircle, XCircle, Wallet, Calendar, Star, ShieldCheck, Link2,
} from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { packages, formatIDR, jobs } from "@/data/mockData";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";

// Demo management view — shows a sample published job's status.
export default function ManageJob() {
  const { t, lang } = useLang();
  const { token } = useParams();
  const job = jobs[0];
  const pkg = packages[0];

  const statusRows = [
    { icon: ShieldCheck, label: t("review_status"), value: lang === "id" ? "Disetujui" : "Approved", tone: "ok" },
    { icon: CheckCircle2, label: t("publication_status"), value: lang === "id" ? "Ditayangkan" : "Published", tone: "ok" },
    { icon: Wallet, label: t("payment_status"), value: lang === "id" ? "Lunas" : "Settled", tone: "ok" },
    { icon: Wallet, label: t("payment_amount"), value: formatIDR(pkg.price), tone: "neutral" },
    { icon: Star, label: t("package"), value: t(pkg.key), tone: "neutral" },
    { icon: Calendar, label: t("publication_date"), value: "2026-09-01", tone: "neutral" },
    { icon: Calendar, label: t("expiration_date"), value: "2026-10-01", tone: "neutral" },
    { icon: Star, label: t("featured_expiration"), value: "—", tone: "neutral" },
    { icon: AlertCircle, label: t("refund_status"), value: lang === "id" ? "Tidak ada" : "None", tone: "neutral" },
  ];

  const toneCls = {
    ok: "text-emerald-600",
    neutral: "text-foreground",
  };

  return (
    <>
      <PageHeader title={t("manage_title")} subtitle={`${t("submission_id")}: BK-${(token || "demo").slice(0, 8).toUpperCase()}`} />
      <div className="container-page py-8">
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-heading text-xl font-bold">{job.title}</h2>
                <p className="text-sm text-muted-foreground">{job.company}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" /> {lang === "id" ? "Aktif" : "Active"}
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {statusRows.map((row, i) => {
              const Icon = row.icon;
              return (
                <div key={i} className={`flex items-center justify-between px-5 py-3.5 ${i !== statusRows.length - 1 ? "border-b border-border" : ""}`}>
                  <span className="inline-flex items-center gap-2.5 text-sm text-muted-foreground">
                    <Icon className="h-4 w-4 text-muted-foreground" /> {row.label}
                  </span>
                  <span className={`text-sm font-semibold ${toneCls[row.tone]}`}>{row.value}</span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild variant="outline" className="flex-1 rounded-full">
              <Link to={`/jobs/${job.slug}`}><Link2 className="mr-1.5 h-4 w-4" /> {lang === "id" ? "Lihat Lowongan" : "View Listing"}</Link>
            </Button>
            <Button asChild className="flex-1 rounded-full">
              <Link to="/post-job">{t("nav_post")}</Link>
            </Button>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            {lang === "id" ? "Simpan tautan ini untuk mengecek status lowongan Anda." : "Keep this link to check your vacancy status."}
          </p>
        </div>
      </div>
    </>
  );
}