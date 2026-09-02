"use client";

import Link from "next/link";
import { Megaphone, ArrowRight } from "lucide-react";
import { useLang } from "@/lib/i18n/context";

export default function PromoBanner() {
  const { t } = useLang();
  return (
    <section className="container-page pb-10 sm:pb-16">
      <div className="flex flex-col items-start gap-4 rounded-2xl border border-border bg-accent p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-foreground/10 text-accent-foreground">
            <Megaphone className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-heading text-lg font-bold text-foreground sm:text-xl">Promo Bulan Ini</h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Pasang 3 lowongan sekaligus dan hemat hingga 20%. Penawaran terbatas.
            </p>
          </div>
        </div>
        <Link href="/post-job" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:gap-1.5 transition-all">
          {t("nav_post")} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}