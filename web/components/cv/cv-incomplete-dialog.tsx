"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import type { CvData, CvSectionKey } from "@/lib/cv/resume";

/**
 * "Are you sure?" guard before a CV is downloaded with obvious gaps.
 *
 * Deliberately advisory only: the user can always continue, because an
 * incomplete CV is sometimes exactly what the seeker wants (e.g. a fresh
 * graduate with no work history yet). It warns instead of blocking.
 */

/** The sections most people regret leaving empty. */
export function missingCvSections(data: CvData): CvSectionKey[] {
  const missing: CvSectionKey[] = [];
  if (!data.basics.summary.trim()) missing.push("summary");
  if (!data.experience.some((e) => e.role || e.company)) missing.push("experience");
  if (!data.education.some((e) => e.degree || e.school)) missing.push("education");
  if (!data.skills.some((s) => s.name)) missing.push("skills");
  return missing;
}

export function cvSectionLabel(t: (key: string) => string, key: CvSectionKey): string {
  return key === "summary" ? t("cv_basics_summary") : t(`cv_step_${key}`);
}

export default function CvIncompleteDialog({
  missing,
  onCancel,
  onConfirm,
}: {
  missing: CvSectionKey[];
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useLang();
  // Portalled to <body>: the editor preview scales its subtree with CSS `zoom`,
  // which would otherwise shrink and mis-centre this fixed overlay.
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHost(document.body);
  }, []);

  if (!missing.length || !host) return null;
  const list = missing.map((key) => cvSectionLabel(t, key)).join(", ");

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-incomplete-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-background p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <h2 id="cv-incomplete-title" className="font-heading text-base font-bold text-foreground">
              {t("cv_incomplete_title")}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t("cv_incomplete_body").replace("{missing}", list)}
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="rounded-full">
            {t("cv_incomplete_no")}
          </Button>
          <Button type="button" size="sm" onClick={onConfirm} className="rounded-full">
            {t("cv_incomplete_yes")}
          </Button>
        </div>
      </div>
    </div>,
    host,
  );
}