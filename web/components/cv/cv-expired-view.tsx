"use client";

import Link from "next/link";
import { Clock3 } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import PageHeader from "@/components/layout/page-header";

/**
 * Expired paid-access state for a CV link (migration 021).
 *
 * The row is kept (money trail intact) — only access is blocked. Shown by both
 * `/cv/[token]` and `/cv/[token]/print` when `access_expires_at` has passed.
 */
export default function CvExpiredView({ expiredAt }: { expiredAt: string }) {
  const { t } = useLang();

  let dateLabel = expiredAt;
  const parsed = Date.parse(expiredAt);
  if (Number.isFinite(parsed)) {
    try {
      dateLabel = new Date(parsed).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      // keep raw value
    }
  }

  return (
    <>
      <PageHeader title={t("cv_expired_title")} subtitle={t("cv_expired_sub")} />
      <div className="container-page py-10">
        <div className="mx-auto max-w-xl rounded-3xl border border-border bg-card p-6 text-center sm:p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
            <Clock3 className="h-6 w-6 text-muted-foreground" />
          </span>
          <h2 className="mt-4 font-heading text-xl font-bold text-foreground">{t("cv_expired_title")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t("cv_expired_body")}
            {dateLabel ? ` ${dateLabel}.` : ""}
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link
              href="/cv"
              className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {t("cv_expired_cta")}
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center justify-center rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-secondary"
            >
              {t("nav_pricing")}
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
