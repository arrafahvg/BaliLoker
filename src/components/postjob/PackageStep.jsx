import React from "react";
import { Check, Star, Crown } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { packages, formatIDR } from "@/data/mockData";
import { cn } from "@/lib/utils";

const tierIcon = { basic: null, featured: Star, premium: Crown };

export default function PackageStep({ selected, onSelect }) {
  const { t } = useLang();
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {packages.map((pkg) => {
        const Icon = tierIcon[pkg.id];
        const isSel = selected === pkg.id;
        return (
          <button
            key={pkg.id}
            type="button"
            onClick={() => onSelect(pkg.id)}
            className={cn(
              "relative flex flex-col rounded-2xl border-2 bg-card p-5 text-left transition-all",
              isSel ? "border-primary shadow-lg shadow-primary/10" : "border-border hover:border-primary/40",
              pkg.id === "premium" && !isSel && "border-amber-200"
            )}
          >
            {pkg.id === "premium" && (
              <span className="absolute -top-3 right-4 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                {t("pkg_premium")}
              </span>
            )}
            <div className="flex items-center gap-2">
              {Icon && <Icon className={cn("h-5 w-5", pkg.id === "premium" ? "text-amber-500" : "text-primary")} />}
              <h3 className="font-heading text-lg font-bold">{t(pkg.key)}</h3>
            </div>
            <p className="mt-3 font-heading text-3xl font-extrabold text-foreground">
              {formatIDR(pkg.price)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{pkg.durationDays} hari · {pkg.featuredDays > 0 ? `${pkg.featuredDays} hari unggulan` : "standar"}</p>

            <ul className="mt-5 space-y-2.5">
              {pkg.features.map((f) => (
                <li key={f} className="flex gap-2 text-sm text-muted-foreground">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {f}
                </li>
              ))}
            </ul>

            <div className={cn(
              "mt-5 flex items-center justify-center rounded-lg border-2 py-2 text-sm font-semibold transition-colors",
              isSel ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground"
            )}>
              {isSel ? "✓ Dipilih" : t("pkg_choose")}
            </div>
          </button>
        );
      })}
    </div>
  );
}