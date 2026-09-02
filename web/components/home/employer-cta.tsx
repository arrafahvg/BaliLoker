"use client";

import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";

export default function EmployerCTA() {
  const { t } = useLang();
  return (
    <section className="container-page py-10 sm:py-14">
      <div className="flex flex-col items-center justify-between gap-6 rounded-3xl border border-border bg-gradient-to-br from-primary to-primary/85 p-8 text-center text-primary-foreground sm:flex-row sm:p-10 sm:text-left">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5" /> {t("fromPrice")}
          </span>
          <h2 className="mt-3 font-heading text-2xl font-extrabold tracking-tight sm:text-3xl">{t("employer_cta_title")}</h2>
          <p className="mt-2 max-w-md text-sm text-primary-foreground/85 sm:text-base">{t("employer_cta_desc")}</p>
        </div>
        <Button asChild size="lg" className="shrink-0 rounded-full bg-background text-foreground hover:bg-background/90">
          <Link href="/post-job">
            {t("employer_cta_btn")} <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </section>
  );
}