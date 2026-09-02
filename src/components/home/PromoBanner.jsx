import React from "react";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";

export default function PromoBanner() {
  const { t, lang } = useLang();
  return (
    <section className="container-page py-10 sm:py-14">
      <div className="relative overflow-hidden rounded-3xl border border-amber-200/60 bg-gradient-to-r from-amber-50 to-orange-50 px-6 py-8 sm:px-10">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-accent">
              {lang === "id" ? "Promo Spesial" : "Special Offer"}
            </p>
            <h3 className="mt-1 font-heading text-xl font-bold text-foreground sm:text-2xl">
              {lang === "id" ? "Paket Featured diskon 20% bulan ini" : "20% off Featured package this month"}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {lang === "id" ? "Tingkatkan visibilitas lowongan Anda dengan harga spesial." : "Boost your vacancy visibility at a special price."}
            </p>
          </div>
          <a href="/post-job" className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90">
            {t("employer_cta_btn")} <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  );
}