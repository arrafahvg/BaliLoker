/**
 * Bilingual labels for the GENERATED DOCUMENT.
 *
 * Deliberately separate from `lib/i18n/translations.ts`: the UI language follows
 * the visitor's cookie (and admin overrides), while the document language is a
 * property of the CV itself — a seeker may read the site in Indonesian and print
 * an English CV for a hotel application, and admin-edited UI strings must never
 * leak into a printed document.
 */

import type { CvLang, CvLanguageLevel, CvSectionKey } from "./resume";

export interface CvDocLabels {
  sections: Record<CvSectionKey, string>;
  present: string;
  levels: Record<CvLanguageLevel, string>;
  /** Shown under the header when the seeker left a field empty. */
  contact: { email: string; phone: string; city: string; website: string };
}

export const CV_DOC_LABELS: Record<CvLang, CvDocLabels> = {
  id: {
    sections: {
      summary: "Ringkasan",
      experience: "Pengalaman Kerja",
      education: "Pendidikan",
      skills: "Keahlian",
      languages: "Bahasa",
      certifications: "Sertifikasi",
    },
    present: "Sekarang",
    levels: {
      basic: "Dasar",
      intermediate: "Menengah",
      fluent: "Mahir",
      native: "Bahasa Ibu",
    },
    contact: { email: "Email", phone: "Telepon", city: "Lokasi", website: "Situs" },
  },
  en: {
    sections: {
      summary: "Profile Summary",
      experience: "Work Experience",
      education: "Education",
      skills: "Skills",
      languages: "Languages",
      certifications: "Certifications",
    },
    present: "Present",
    levels: {
      basic: "Basic",
      intermediate: "Intermediate",
      fluent: "Fluent",
      native: "Native",
    },
    contact: { email: "Email", phone: "Phone", city: "Location", website: "Website" },
  },
};

export function cvLabels(lang: CvLang): CvDocLabels {
  return CV_DOC_LABELS[lang] ?? CV_DOC_LABELS.id;
}

/** "Jan 2022 – Present" / "Jan 2022 – Sekarang"; tolerates half-filled periods. */
export function cvPeriod(
  start: string,
  end: string,
  current: boolean,
  lang: CvLang,
): string {
  const from = start.trim();
  const to = current ? cvLabels(lang).present : end.trim();
  if (from && to) return `${from} – ${to}`;
  return from || to || "";
}