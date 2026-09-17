"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import CvPaginatedSheet from "./cv-paginated-sheet";
import type { CvData } from "@/lib/cv/resume";

/**
 * Print/PDF view. Renders the same `CvSheet` the editor previews, so what the
 * user saw is exactly what prints.
 *
 * Two small but important touches:
 *  - The document title is set to "<name> - CV" so the browser's "Save as PDF"
 *    suggests a sensible filename instead of the app title.
 *  - The print dialog is opened automatically once, after a short delay so
 *    fonts/layout are settled (Chrome otherwise prints before the sheet has
 *    finished laying out on slow connections).
 */
export default function CvPrintView({ token, data }: { token: string; data: CvData }) {
  const { t } = useLang();
  const [printed, setPrinted] = useState(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const previous = document.title;
    const name = data.basics.fullName.trim() || "CV";
    document.title = `${name} - CV`;
    return () => {
      document.title = previous;
    };
  }, [data.basics.fullName]);

  useEffect(() => {
    if (printed) return;
    const timer = setTimeout(() => {
      setPrinted(true);
      window.print();
    }, 600);
    return () => clearTimeout(timer);
  }, [printed]);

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
          <p className="hidden text-xs text-muted-foreground sm:block">{t("cv_print_hint")}</p>
          <p className="hidden text-xs text-muted-foreground sm:block">{t("cv_multi_page_hint")}</p>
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

      <div className="container-page pt-6">
        <div ref={sheetRef} className="cv-print-shell mx-auto w-fit">
          <CvPaginatedSheet data={data} />
        </div>
        <p className="no-print mt-5 text-center text-xs text-muted-foreground sm:hidden">{t("cv_print_hint")}</p>
      </div>
    </div>
  );
}