import React from "react";
import { MapPin, Briefcase, Wallet, Building2, Check } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { categories, packages, formatIDR } from "@/data/mockData";

export default function PreviewStep({ form, pkgId, set }) {
  const { t } = useLang();
  const cat = categories.find((c) => c.slug === form.categorySlug);
  const pkg = packages.find((p) => p.id === pkgId);
  const salary = form.salaryMin ? `${formatIDR(Number(form.salaryMin))}${form.salaryMax ? " – " + formatIDR(Number(form.salaryMax)) : ""}${t("per_month")}` : t("not_specified");

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-heading text-xl font-bold">{form.title || "—"}</h3>
            <p className="text-sm text-muted-foreground">{form.company || "—"}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {form.area ? `${form.area}, ` : ""}{form.regency || "—"}</span>
              <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {cat?.name || "—"}</span>
              <span className="inline-flex items-center gap-1"><Wallet className="h-3.5 w-3.5" /> {salary}</span>
            </div>
          </div>
        </div>
        {form.description && <p className="mt-4 whitespace-pre-line text-sm text-muted-foreground">{form.description}</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Info label={t("job_type")} value={form.type} />
        <Info label={t("experience")} value={form.experience || "—"} />
        <Info label={t("education")} value={form.education || "—"} />
        <Info label={t("num_positions")} value={form.positions || "—"} />
      </div>

      <div className="rounded-2xl border border-primary/30 bg-primary/[0.03] p-5">
        <p className="text-sm font-semibold text-foreground">{t("package")}: {pkg ? t(pkg.key) : "—"}</p>
        <p className="mt-1 text-2xl font-extrabold text-primary">{pkg ? formatIDR(pkg.price) : "—"}</p>
      </div>

      <div className="space-y-3 rounded-xl border border-border bg-secondary/30 p-4">
        <label className="flex items-start gap-2.5 text-sm text-foreground">
          <input type="checkbox" checked={form.confirmAccurate} onChange={(e) => set("confirmAccurate", e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-border text-primary" />
          {t("confirm_accuracy")}
        </label>
        <label className="flex items-start gap-2.5 text-sm text-foreground">
          <input type="checkbox" checked={form.agreeTerms} onChange={(e) => set("agreeTerms", e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-border text-primary" />
          {t("agree_terms")}
        </label>
      </div>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}