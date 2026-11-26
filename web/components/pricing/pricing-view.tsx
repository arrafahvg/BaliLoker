"use client";

import Link from "next/link";
import { Check, UserX, ShieldCheck, ArrowRight } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { formatIDR } from "@/data/seed";
import { resolvePackagePricing } from "@/lib/package-promo";
import PageHeader from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import type { Package, Tier } from "@/types";
import { cn } from "@/lib/utils";

const tierStyle: Record<Tier, { ring: string; badge: string; badgeText: string }> = {
  web_only: { ring: "border-border", badge: "bg-slate-500", badgeText: "" },
  normal: { ring: "border-border", badge: "bg-primary", badgeText: "" },
  featured: { ring: "border-primary/40", badge: "bg-primary", badgeText: "FEATURED" },
  premium: { ring: "border-amber-300/60 bg-amber-50/30", badge: "bg-gradient-to-r from-amber-400 to-orange-500", badgeText: "PREMIUM" },
};

export default function PricingView({ packages }: { packages: Package[] }) {
  const { t } = useLang();

  return (
    <>
      <PageHeader title={t("pricing_title")} subtitle={t("pricing_sub")} />
      <div className="container-page py-10">
        <div className="mx-auto max-w-6xl">
          {/* Packages grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {packages.map((p) => {
              const style = tierStyle[p.tier] ?? tierStyle.normal;
              const pricing = resolvePackagePricing(p.price, p.promoPrice, p.promoPercent);
              const highlighted = pricing.hasPromo || p.tier === "premium";
              return (
                <div
                  key={p.id}
                  className={cn(
                    "flex flex-col rounded-2xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg",
                    style.ring,
                    highlighted ? "ring-2 ring-primary shadow-lg shadow-primary/10" : ""
                  )}
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-lg font-bold text-foreground">{t(p.key)}</h2>
                    {style.badgeText && (
                      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground", style.badge)}>
                        {style.badgeText}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{p.tagline}</p>

                  <div className="mt-4 flex flex-wrap items-baseline gap-1.5">
                    {pricing.hasPromo && (
                      <span className="font-heading text-base font-semibold text-muted-foreground line-through">
                        {formatIDR(pricing.basePrice)}
                      </span>
                    )}
                    <span className={cn("font-heading text-2xl font-extrabold", pricing.hasPromo ? "text-emerald-600 dark:text-emerald-400" : "text-foreground")}>
                      {formatIDR(pricing.finalPrice)}
                    </span>
                  </div>
                  {pricing.hasPromo && (
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      -{pricing.discountPercent}% · {t("pkg_promo")}
                    </span>
                  )}

                  <ul className="mt-4 space-y-1.5">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-xs text-muted-foreground">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        {f}
                      </li>
                    ))}
                  </ul>

                  <Button asChild className="mt-5 w-full rounded-full text-xs sm:text-sm whitespace-normal leading-tight py-2.5 h-auto">
                    <Link href="/post-job">{t("employer_cta_btn")}</Link>
                  </Button>
                </div>
              );
            })}
          </div>
          {/* Job seeker note */}
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <UserX className="h-5 w-5" />
                </span>
                <h2 className="font-heading text-lg font-bold text-foreground">{t("pricing_seekers_title")}</h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("pricing_seekers_body")}</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <h2 className="font-heading text-lg font-bold text-foreground">{t("trust_title")}</h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("pricing_review")}</p>
            </div>
          </div>

          {/* CTA */}
          <div className="mt-10 rounded-2xl bg-accent p-8 text-center">
            <h2 className="font-heading text-xl font-bold text-foreground">{t("employer_cta_title")}</h2>
            <p className="mt-1 mx-auto max-w-xl text-center text-sm text-muted-foreground">{t("employer_cta_desc")}</p>
            <Button asChild className="mt-4 rounded-full">
              <Link href="/post-job" className="inline-flex items-center gap-1.5">
                {t("employer_cta_btn")} <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
