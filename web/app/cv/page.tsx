import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { Lang } from "@/types";
import CvLandingView from "@/components/cv/cv-landing-view";
import { getCvExportPricing } from "@/lib/cv/repository";
import { cvSampleData } from "@/lib/cv/sample";
import JsonLd from "@/components/seo/jsonld";
import { translations } from "@/lib/i18n/translations";
import { SITE_NAME, siteUrl } from "@/lib/seo";
import { formatIDR } from "@/data/seed";

/**
 * CV Maker landing page — the public, indexable surface of the product.
 *
 * SEO: it targets the phrases Indonesian job seekers actually type ("bikin cv
 * gratis", "buat cv gratis", "contoh cv", "cv bahasa inggris") and ships
 * FAQPage + WebApplication structured data so Google can render rich results and
 * AI assistants can quote the product's real answers instead of guessing.
 *
 * The FAQ text is read from the shared i18n dictionary, so what search engines
 * index can never drift from what the page actually shows.
 */

const TITLE: Record<Lang, string> = {
  id: "Bikin CV Gratis — Buat CV Profesional Online",
  en: "Make a Free CV — Professional CV Builder Online",
};

const DESC: Record<Lang, string> = {
  id: "Bikin CV gratis dan profesional untuk melamar kerja di Bali. Pilih template ATS-friendly, lihat pratinjau A4 langsung, tanpa registrasi. Bisa Bahasa Indonesia atau Inggris.",
  en: "Make a free, professional CV for jobs in Bali. Choose an ATS-friendly template, see a live A4 preview, no registration. Indonesian or English.",
};

const KEYWORDS = [
  "bikin cv gratis",
  "buat cv gratis",
  "buat cv online",
  "contoh cv",
  "template cv",
  "cv maker",
  "cv bahasa inggris",
  "cv ats friendly",
  "lowongan kerja bali",
  "cv bali",
];

const FAQ_COUNT = 5;

export async function generateMetadata(): Promise<Metadata> {
  const lang: Lang = (await cookies()).get("balikerja_lang")?.value === "en" ? "en" : "id";
  return {
    title: TITLE[lang],
    description: DESC[lang],
    keywords: KEYWORDS,
    alternates: { canonical: "/cv" },
    openGraph: {
      title: TITLE[lang],
      description: DESC[lang],
      type: "website",
      siteName: SITE_NAME,
      locale: lang === "en" ? "en_US" : "id_ID",
      url: siteUrl() + "/cv",
    },
    twitter: {
      card: "summary_large_image",
      title: TITLE[lang],
      description: DESC[lang],
    },
  };
}

export const dynamic = "force-dynamic";

export default async function CvMakerPage() {
  const lang: Lang = (await cookies()).get("balikerja_lang")?.value === "en" ? "en" : "id";

  // Price comes from the DB (§54). Before the migration runs this resolves to
  // null and the page simply omits the price block instead of advertising a
  // number we cannot charge.
  const pricing = await getCvExportPricing();

  const dict = translations[lang] ?? translations.id;
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: Array.from({ length: FAQ_COUNT }, (_, i) => i + 1).map((n) => ({
      "@type": "Question",
      name: dict[`cv_faq_q${n}`],
      acceptedAnswer: { "@type": "Answer", text: dict[`cv_faq_a${n}`] },
    })),
  };
  const appJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "BaliKerja CV Maker",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: siteUrl() + "/cv",
    inLanguage: ["id", "en"],
    description: DESC[lang],
    isAccessibleForFree: true,
    featureList: [dict.cv_step_1, dict.cv_step_2, dict.cv_step_3],
    // Building and previewing are free; only the PDF download is paid, so the
    // offer is published only when a real price exists in the DB. The label
    // mirrors the on-page copy — admin price via {price}, free copy at 0.
    // If an admin translation override lacks the placeholder, append the price
    // so the number can never silently disappear.
    ...(pricing
      ? {
          offers: {
            "@type": "Offer",
            price: String(pricing.finalPrice),
            priceCurrency: "IDR",
            description:
              pricing.finalPrice <= 0
                ? dict.cv_hero_paid_free
                : (() => {
                    const template = String(dict.cv_hero_paid);
                    const price = formatIDR(pricing.finalPrice);
                    return template.includes("{price}") ? template.replace("{price}", price) : `${template} ${price}`;
                  })(),
            url: siteUrl() + "/cv",
          },
        }
      : {}),
  };

  return (
    <>
      <CvLandingView pricing={pricing} sample={cvSampleData(lang)} docLang={lang} />
      <JsonLd data={[faqJsonLd, appJsonLd]} />
    </>
  );
}