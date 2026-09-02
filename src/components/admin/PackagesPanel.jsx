import React from "react";
import { Star, Check } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { packages, formatIDR } from "@/data/mockData";

export default function PackagesPanel() {
  const { t } = useLang();
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {packages.map((pkg) => (
        <div key={pkg.id} className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-lg font-bold text-foreground">{t(pkg.key)}</h3>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${pkg.tier === "premium" ? "bg-gradient-to-r from-amber-400 to-orange-500 text-white" : pkg.tier === "featured" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
              {pkg.tier}
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-foreground">{formatIDR(pkg.price)}</p>
          <p className="text-xs text-muted-foreground">{pkg.durationDays} {t("package_per")} · {pkg.featuredDays} {t("package_featured_for")}</p>
          <ul className="mt-4 space-y-2">
            {pkg.features.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {f}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}