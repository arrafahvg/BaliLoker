"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, AlertCircle, Wallet, Calendar, Star, ShieldCheck, Link as LinkIcon } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { packages, formatIDR, jobs } from "@/data/seed";
import PageHeader from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";

export default function ManageJobView() {
  const { t } = useLang();
  const { token } = useParams<{ token: string }>();
  const job = jobs[0];
  const pkg = packages[0];

  const statusRows = [
    { icon: ShieldCheck, label: t("review_status"), value: t("status_approved"), ok: true },
    { icon: CheckCircle2, label: t("publication_status"), value: t("status_published"), ok: true },
    { icon: Wallet, label: t("payment_status"), value: t("status_settled"), ok: true },
    { icon: Wallet, label: t("payment_amount"), value: formatIDR(pkg.price), ok: false },
    { icon: Star, label: t("package"), value: t(pkg.key), ok: false },
    { icon: Calendar, label: t("publication_date"), value: "2026-09-01", ok: false },
    { icon: Calendar, label: t("expiration_date"), value: "2026-10-01", ok: false },
    { icon: Star, label: t("featured_expiration"), value: "—", ok: false },
    { icon: AlertCircle, label: t("refund_status"), value: t("status_none"), ok: false },
  ];

  return (
    <>
      <PageHeader
        title={t("manage_title")}
        subtitle={`${t("submission_id")}: BK-${(token || "demo").slice(0, 8).toUpperCase()}`}
      />
      <div className="container-page py-8">
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-heading text-xl font-bold">{job.title}</h2>
                <p className="text-sm text-muted-foreground">{job.company}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" /> {t("status_active")}
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {statusRows.map((row, i) => {
              const Icon = row.icon;
              return (
                <div
                  key={i}
                  className={`flex items-center justify-between px-5 py-3.5 ${i !== statusRows.length - 1 ? "border-b border-border" : ""}`}
                >
                  <span className="inline-flex items-center gap-2.5 text-sm text-muted-foreground">
                    <Icon className="h-4 w-4 text-muted-foreground" /> {row.label}
                  </span>
                  <span className={`text-sm font-semibold ${row.ok ? "text-emerald-600" : "text-foreground"}`}>{row.value}</span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild variant="outline" className="flex-1 rounded-full">
              <Link href={`/jobs/${job.slug}`}>
                <LinkIcon className="mr-1.5 h-4 w-4" /> {t("view_listing")}
              </Link>
            </Button>
            <Button asChild className="flex-1 rounded-full">
              <Link href="/post-job">{t("nav_post")}</Link>
            </Button>
          </div>

          <p className="text-center text-xs text-muted-foreground">{t("keep_link")}</p>
        </div>
      </div>
    </>
  );
}