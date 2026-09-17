import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CvEditorView from "@/components/cv/cv-editor-view";
import { getCvDocumentByToken, getCvExportPricing } from "@/lib/cv/repository";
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

  // Repair anything stored by an older/partial payload instead of crashing.
  const parsed = parseCvData(row.data);
  const data = parsed.data ?? emptyCvData(row.lang === "en" ? "en" : "id");
  const pricing = await getCvExportPricing();

  // Midtrans appends order_id / transaction_status to the finish callback. If we
  // came back from a payment attempt, the editor polls for confirmation instead
  // of assuming the order failed.
  const returnedFromPayment =
    row.status !== "PURCHASED" &&
    (typeof query.order_id === "string" || typeof query.transaction_status === "string");

  return (
    <CvEditorView
      token={token}
      initialData={data}
      purchased={row.status === "PURCHASED"}
      priceIdr={pricing ? pricing.finalPrice : null}
      returnedFromPayment={returnedFromPayment}
    />
  );
}