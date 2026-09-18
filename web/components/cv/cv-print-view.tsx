"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import CvPaginatedSheet from "./cv-paginated-sheet";
import type { CvData } from "@/lib/cv/resume";

/**
 * Print/PDF view. Renders the same `CvSheet` the editor previews, so what the
 * user saw is exactly what prints.
 *
 * The document title is set to "<name> - CV" so the browser's "Save as PDF"
 * suggests a sensible filename instead of the app title.
 *
 * Important (owner-reported): the print dialog must stay UNDER THE USER'S CONTROL.
 * It used to open automatically, which blocked the page and was easy to dismiss by
 * accident. The buttons in the toolbar now open it explicitly, and an on-screen
 * panel explains the two settings that matter for a clean A4 PDF (margins "None"
 * and A4 size) — the CV's page margins live inside the sheet, so a browser-enforced
 * margin would shift them (that is what caused the missing top margin on page 2).
 */
export default function CvPrintView({ token, data }: { token: string; data: CvData }) {
  const { t } = useLang();

  useEffect(() => {
    const previous = document.title;
    const name = data.basics.fullName.trim() || "CV";
    document.title = `${name} - CV`;
    return () => {
      document.title = previous;
    };
  }, [data.basics.fullName]);

  return (
    <div className="cv-print-doc bg-secondary/40 pb-16">
      <div className="cv-print-toolbar no-print sticky top-16 z-30 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="container-page flex flex-wrap items-center justify-between gap-3 py-3">
          <Link
            href={`/cv/${token}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("cv_back")}
          </Link>
          <p className="hidden text-xs text-muted-foreground sm:block">{t("cv_print_auto_hint")}</p>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
          >
            <Printer className="h-4 w-4" />
            {t("cv_print")}
          </button>
        </div>
      </div>

      <div className="cv-print-instructions no-print container-page pt-6">
        <section className="mx-auto max-w-2xl rounded-2xl border border-border bg-background p-5">
          <h2 className="font-heading text-sm font-bold text-foreground">{t("cv_print_manual_title")}</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li>{t("cv_print_step1")}</li>
            <li>{t("cv_print_step2")}</li>
            <li>{t("cv_print_step3")}</li>
          </ol>
          <p className="mt-3 rounded-md bg-emerald-50/60 border border-emerald-100/70 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-900/25 dark:border-emerald-800/50 dark:text-emerald-200">
            {t("cv_print_edit_note")}
          </p>
        </section>
      </div>

      <div className="container-page pt-6">
        <div className="cv-print-shell mx-auto w-fit">
          <CvPaginatedSheet data={data} />
        </div>
        <p className="no-print mt-5 text-center text-xs text-muted-foreground sm:hidden">{t("cv_print_auto_hint")}</p>
      </div>
    </div>
  );
}