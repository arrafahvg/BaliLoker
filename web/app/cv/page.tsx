import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { Lang } from "@/types";
import CvLandingView from "@/components/cv/cv-landing-view";
import { getCvExportPricing } from "@/lib/cv/repository";
import { cvSampleData } from "@/lib/cv/sample";
import { SITE_NAME, siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "CV Maker — Buat CV Profesional Gratis",
  description:
    "Buat CV profesional untuk melamar kerja di Bali. Pilih template ATS-friendly, lihat pratinjau A4 langsung, tanpa registrasi. Gratis membuat, unduh PDF hanya Rp5.000.",
  alternates: { canonical: "/cv" },
  openGraph: {
    title: "CV Maker — Buat CV Profesional Gratis",
    description:
      "Pilih template ATS-friendly, lihat pratinjau A4 langsung, tanpa registrasi. Gratis membuat, unduh PDF hanya Rp5.000.",
    type: "website",
    siteName: SITE_NAME,
    locale: "id_ID",
    url: siteUrl() + "/cv",
  },
  twitter: {
    card: "summary_large_image",
    title: "CV Maker — Buat CV Profesional Gratis",
    description: "Template ATS-friendly, pratinjau A4 langsung, tanpa registrasi.",
  },
};

export const dynamic = "force-dynamic";

export default async function CvMakerPage() {
  const cookieLang = (await cookies()).get("balikerja_lang")?.value === "en" ? "en" : "id";
  const docLang = cookieLang as Lang;

  // Price comes from the DB (§54). Before the migration runs this resolves to
  // null and the page simply omits the price block instead of advertising a
  // number we cannot charge.
  const pricing = await getCvExportPricing();

  return <CvLandingView pricing={pricing} sample={cvSampleData(docLang)} docLang={docLang} />;
}