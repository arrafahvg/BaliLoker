import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CvEditorView from "@/components/cv/cv-editor-view";
import CvExpiredView from "@/components/cv/cv-expired-view";
import { getCvDocumentByToken, getCvExportPricing, hasPaidCvPayment, isCvAccessExpired, repairCvPurchaseStatus } from "@/lib/cv/repository";
import { getPendingPayment } from "@/lib/payment/service";
import { emptyCvData, parseCvData } from "@/lib/cv/resume";

/**
 * Private CV editor. The URL token IS the credential (no job-seeker accounts),
 * exactly like `/manage/job/[token]` — so it must never be cached or indexed.
 */
export const metadata: Metadata = {
  title: "Editor CV — BaliKerja",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CvEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const row = await getCvDocumentByToken(token);
  if (!row) notFound();

  // Paid access window (migration 021): an expired link renders the expired
  // state instead of the editor — the row is kept, only access is blocked.
  if (isCvAccessExpired(row)) {
    return <CvExpiredView expiredAt={String(row.access_expires_at ?? "")} />;
  }

  // Same self-healing entitlement as the print route: a CV with a settled
  // payment is treated as purchased even if an older autosave bug downgraded
  // its status, and the status is repaired so the editor shows the paid state.
  let purchased = row.status === "PURCHASED";
  if (!purchased && row.id) {
    purchased = await hasPaidCvPayment(String(row.id));
    if (purchased) await repairCvPurchaseStatus(String(row.id));
  }
  // Free / 100%-discount product: treat as already purchased so the download
  // button is available without going through the payment flow.
  if (!purchased) {
    const freePricing = await getCvExportPricing();
    if (freePricing && freePricing.finalPrice <= 0) purchased = true;
  }

  // Repair anything stored by an older/partial payload instead of crashing.
  const parsed = parseCvData(row.data);
  const data = parsed.data ?? emptyCvData(row.lang === "en" ? "en" : "id");
  const pricing = await getCvExportPricing();

  // Midtrans appends order_id / transaction_status to the finish callback. If we
  // came back from a payment attempt, the editor polls for confirmation instead
  // of assuming the order failed.
  const returnedFromPayment =
    !purchased &&
    (typeof query.order_id === "string" || typeof query.transaction_status === "string");

  // An unfinished order (the buyer closed Snap before paying) must always be
  // resumable — otherwise "pay" would look like it failed with no way back.
  const pending = purchased || !row.id ? null : await getPendingPayment({ cvDocumentId: String(row.id) });

  return (
    <CvEditorView
      token={token}
      initialData={data}
      purchased={purchased}
      priceIdr={pricing ? pricing.finalPrice : null}
      returnedFromPayment={returnedFromPayment}
      accessExpiresAt={row.access_expires_at ?? null}
      pendingPayment={
        pending
          ? { externalId: pending.externalId, amountIdr: pending.amountIdr, resumeUrl: pending.resumeUrl }
          : null
      }
    />
  );
}