"use client";

import { Check } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { formatIDR } from "@/data/seed";
import { resolvePackagePricing } from "@/lib/package-promo";
import type { Package, Tier } from "@/types";
import { cn } from "@/lib/utils";

const tierStyle: Record<Tier, { ring: string; label: string }> = {
  normal: { ring: "border-border", label: "" },
  featured: { ring: "border-primary/40", label: "FEATURED" },
  premium: { ring: "border-amber-300/60 bg-amber-50/30", label: "PREMIUM" },
};

export default function PackageStep({
  packages,
  selected,
  onSelect,
}: {
  packages: Package[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  const { t } = useLang();

  return (
    <div>
      <p className="mb-4 text-sm text-muted-foreground">{t("pkg_choose")}</p>
      <div className="space-y-3">
        {packages.map((p) => {
          const active = selected === p.id;
          const style = tierStyle[p.tier];
          const pricing = resolvePackagePricing(p.price, p.promoPrice, p.promoPercent);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelect(p.id)}
              className={cn(
                "w-full rounded-2xl border bg-card p-5 text-left transition-all",
                style.ring,
                active ? "ring-2 ring-primary" : "hover:border-primary/40"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    {tierStyle[p.tier].label && (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground",
                          p.tier === "premium" ? "bg-gradient-to-r from-amber-400 to-orange-500" : "bg-primary"
                        )}
                      >
                        {tierStyle[p.tier].label}
                      </span>
                    )}
                    <h3 className="font-heading text-lg font-bold text-foreground">{t(p.key)}</h3>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{p.tagline}</p>
                </div>
                <div className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border", active ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                  {active && <Check className="h-3.5 w-3.5" />}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-end gap-2">
                {pricing.hasPromo && (
                  <span className="font-heading text-base font-semibold text-muted-foreground line-through">
                    {formatIDR(pricing.basePrice)}
                  </span>
                )}
                <span className={cn("font-heading text-2xl font-extrabold", pricing.hasPromo ? "text-emerald-600 dark:text-emerald-400" : "text-foreground")}>
                  {formatIDR(pricing.finalPrice)}
                </span>
                <span className="pb-1 text-xs text-muted-foreground">/ {p.durationDays} {t("per_month").replace("/", "")}</span>
                {pricing.hasPromo && (
                  <span className="mb-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    -{pricing.discountPercent}% · {t("pkg_promo")}
                  </span>
                )}
              </div>

              <ul className="mt-3 space-y-1.5">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {f}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
    </div>
  );
}