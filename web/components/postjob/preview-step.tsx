"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n/context";
import { formatIDR } from "@/data/seed";
import { resolvePackagePricing } from "@/lib/package-promo";
import { CheckToggle } from "./form-fields";
import { allTitles, parseExtraTitles, titlesLabel } from "@/lib/job-titles";
import { RichContent } from "@/components/ui/rich-content";
import type { PostForm } from "./post-job-view";
import type { SetFn } from "./job-info-step";
import type { Package } from "@/types";

export default function PreviewStep({
  form,
  packages,
  set,
}: {
  form: PostForm;
  packages: Package[];
  set: SetFn;
}) {
  const { t } = useLang();
  const pkg = packages.find((p) => p.id === form.pkgId);
  const pricing = pkg ? resolvePackagePricing(pkg.price, pkg.promoPrice, pkg.promoPercent) : null;
  const location = form.area ? `${form.area}, ${form.regency}` : form.regency;
  const allLocations = form.branches && form.branches.length > 0
    ? form.branches.map((b) => (b.area ? `${b.area}, ${b.regency}` : b.regency)).join(" • ")
    : form.locationIds.length ? form.locationIds.join(", ") : location;
  const allTypes = form.typeIds.length ? form.typeIds.join(", ") : form.type;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-5">
        <p className="text-xs text-muted-foreground">{t("job_title")}</p>
        <h3 className="mt-0.5 font-heading text-lg font-bold text-foreground">
          {titlesLabel(allTitles(form.title, parseExtraTitles(form.extraTitles, form.title).titles)) || "—"}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{form.company}</p>

        <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <PreviewItem label={t("location")} value={allLocations} />
          <PreviewItem label={t("job_type")} value={allTypes} />
          <PreviewItem label={t("package")} value={pkg ? t(pkg.key) : form.pkgId} />
          {pricing && pricing.hasPromo ? (
            <div className="rounded-lg bg-secondary/50 px-3 py-2">
              <p className="text-[11px] text-muted-foreground">{t("payment_amount")}</p>
              <p className="flex flex-wrap items-baseline gap-1.5 text-sm">
                <span className="text-muted-foreground line-through">{formatIDR(pricing.basePrice)}</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatIDR(pricing.finalPrice)}</span>
                <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  -{pricing.discountPercent}%
                </span>
              </p>
            </div>
          ) : (
            <PreviewItem label={t("payment_amount")} value={pricing ? formatIDR(pricing.finalPrice) : "—"} />
          )}
          <PreviewItem label={t("regency")} value={form.regency} />
          <PreviewItem label={t("experience")} value={form.experience || t("not_specified")} />
        </div>

        {form.description && (
          <div className="mt-4 border-t border-border pt-4">
            <p className="mb-1 text-xs text-muted-foreground">{t("job_description")}</p>
            <RichContent html={form.description} />
          </div>
        )}
      </div>

      <div className="space-y-3 rounded-2xl border border-border bg-accent/40 p-5">
        <CheckToggle
          label={t("confirm_accuracy")}
          checked={form.confirmAccurate}
          onChange={(v) => set("confirmAccurate", v)}
        />
        <CheckToggle
          label={t("agree_terms")}
          checked={form.agreeTerms}
          onChange={(v) => set("agreeTerms", v)}
        />
        <p className="pt-1 text-xs text-muted-foreground">
          {t("agree_terms_prefix")}{" "}
          <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
            {t("agree_terms_link")}
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

function PreviewItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-secondary/50 px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="break-words text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}