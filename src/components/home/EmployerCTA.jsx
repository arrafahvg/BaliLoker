import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import { formatIDR } from "@/data/mockData";

export default function EmployerCTA() {
  const { t } = useLang();
  return (
    <section className="container-page py-10 sm:py-14">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-[hsl(174_60%_20%)] px-6 py-12 text-primary-foreground sm:px-12 sm:py-16">
        <div
          className="absolute inset-0 opacity-20"
          style={{ backgroundImage: "radial-gradient(circle at 85% 15%, hsl(32 88% 56%) 0, transparent 45%)" }}
        />
        <div className="relative max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> {t("fromPrice")}
          </span>
          <h2 className="mt-4 font-heading text-3xl font-extrabold leading-tight sm:text-4xl">
            {t("employer_cta_title")}
          </h2>
          <p className="mt-3 max-w-md text-pretty text-primary-foreground/80">{t("employer_cta_desc")}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild size="lg" className="rounded-full bg-accent px-6 font-semibold text-accent-foreground hover:bg-accent/90">
              <Link to="/post-job">{t("employer_cta_btn")} <ArrowRight className="ml-1.5 h-4 w-4" /></Link>
            </Button>
            <span className="text-sm text-primary-foreground/70">{t("hero_employer_sub")}</span>
          </div>
        </div>
      </div>
    </section>
  );
}