import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import CvPrintView from "@/components/cv/cv-print-view";
import CvExpiredView from "@/components/cv/cv-expired-view";
import { getCvDocumentByToken, getCvExportPricing, hasPaidCvPayment, isCvAccessExpired, recordCvExport, repairCvPurchaseStatus } from "@/lib/cv/repository";
import { emptyCvData, parseCvData } from "@/lib/cv/resume";

/**
 * Print / PDF export surface for one CV (docs/BALI_KERJA_CV_MAKER_SPEC.md §3).
 *
 * It renders ONLY the A4 sheet; the global site chrome (header/footer/bottom-nav
 * from components/providers.tsx) plus this page's toolbar are hidden by the
 * `@media print` rules in globals.css, so the printed output is the CV alone.
 *
 * Phase 1: reachable so print fidelity can be verified on staging.
 * Phase 2: this is the route the paid entitlement check gates.
 */
export const metadata: Metadata = {
  title: "CV — BaliKerja",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CvPrintPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await getCvDocumentByToken(token);
  if (!row) notFound();

  // Paid access window (migration 021): expired links cannot download either —
  // otherwise the editor gate alone would not stop post-expiry reuse.
  if (isCvAccessExpired(row)) {
    return <CvExpiredView expiredAt={String(row.access_expires_at ?? "")} />;
  }

  // Entitlement (spec §6): the PDF IS the product, so an unpaid CV is sent back
  // to the editor instead of being exportable. This is the actual paywall — the
  // UI only reflects it. Fallback: if the status was ever wrongly downgraded
  // but a settled payment exists, repair it and let the buyer through — a
  // paying customer must never be bounced off their own CV.
  let purchased = row.status === "PURCHASED";
  if (!purchased && row.id) {
    purchased = await hasPaidCvPayment(String(row.id));
    if (purchased) await repairCvPurchaseStatus(String(row.id));
  }
  // Free / 100%-discount product: bypass the paywall entirely.
  if (!purchased) {
    const pricing = await getCvExportPricing();
    if (pricing && pricing.finalPrice <= 0) purchased = true;
  }
  if (!purchased) redirect(`/cv/${token}?unpaid=1`);

  // Best-effort analytics: how many times this paid CV was exported (§35).
  await recordCvExport(token);

  const parsed = parseCvData(row.data);
  const data = parsed.data ?? emptyCvData(row.lang === "en" ? "en" : "id");

  return <CvPrintView token={token} data={data} />;
}