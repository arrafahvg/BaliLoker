import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { midtransProvider } from "@/lib/payment/midtrans";
import { markPaymentPaid } from "@/lib/payment/settle";
import type { PaymentProvider } from "@/lib/payment/provider";
import { resolvePackagePricing } from "@/lib/package-promo";
import { getCvExportPricing } from "@/lib/cv/repository";
import type { PaymentPurpose } from "@/types/database";

/**
 * Payment orchestration (spec §5–6, §77): owns the payments table and
 * provider calls. Webhook processing lives in ./webhook.ts.
 */

export function getProvider(): PaymentProvider {
  switch (process.env.PAYMENT_PROVIDER) {
    case "midtrans":
    case undefined:
    case "":
      return midtransProvider;
    default:
      // Xendit etc. added here by implementing PaymentProvider (§5).
      throw new Error(`UNKNOWN_PAYMENT_PROVIDER: ${process.env.PAYMENT_PROVIDER}`);
  }
}

export interface PaymentInitResult {
  externalId: string;
  redirectUrl: string | null;
  configured: boolean;
  /**
   * True when the order is already settled — either because it was paid
   * earlier, or because the total was 0 (free product / 100% discount) and the
   * gateway was bypassed entirely (spec §6).
   */
  paid: boolean;
}

/**
 * Creates a provider transaction for a submission awaiting payment.
 * When the provider is not configured (local dev), records a PENDING payment
 * and returns redirectUrl null — the flow continues via manual moderation.
 */
export async function createProviderPayment(
  submissionId: string,
  baseUrlOverride?: string
): Promise<PaymentInitResult> {
  const { data: submission } = await supabaseAdmin
    .from("job_submissions")
    .select("id, contact_name, contact_email, contact_phone, jobs!job_submissions_job_id_fkey(management_token), job_packages(code, price_idr, promo_price_idr, promo_percent)")
    .eq("id", submissionId)
    .single();

  if (!submission) throw new Error("SUBMISSION_NOT_FOUND");
  const pkgRaw = submission.job_packages as { code: string; price_idr: number; promo_price_idr: number | null; promo_percent: number | null } | { code: string; price_idr: number; promo_price_idr: number | null; promo_percent: number | null }[] | undefined;
  const pkg = Array.isArray(pkgRaw) ? pkgRaw[0] : pkgRaw;
  if (!pkg) throw new Error("PACKAGE_NOT_FOUND");
  // The charged amount is the promo-aware price resolved from the DB row —
  // never a client-supplied value (§6).
  const pricing = resolvePackagePricing(pkg.price_idr, pkg.promo_price_idr, pkg.promo_percent);
  const jobsRaw = submission.jobs as { management_token: string } | { management_token: string }[] | undefined;
  const job = Array.isArray(jobsRaw) ? jobsRaw[0] : jobsRaw;
  const managementToken = job?.management_token;

  // -------------------------------------------------------------------------
  // Zero-total checkout: free product or 100% discount (spec §6).
  // The amount is resolved from the DB row above, never from the client, so a
  // free order can only happen when the product itself is free. Midtrans is
  // bypassed completely and the order is settled internally.
  // Runs before the gateway logic so a free price never creates a Snap session.
  // -------------------------------------------------------------------------
  if (pricing.finalPrice <= 0) {
    const settled = await settleZeroTotalPayment({ purpose: "job_post", submissionId });
    return { externalId: settled.externalId, redirectUrl: null, configured: true, paid: true };
  }

  // Already has an active payment? Reuse it (idempotent re-entry).
  const { data: existing } = await supabaseAdmin
    .from("payments")
    .select("external_id, provider_ref, status")
    .eq("submission_id", submissionId)
    .in("status", ["PENDING", "PAID"])
    .maybeSingle();

  let externalId: string;
  if (existing) {
    if (existing.status === "PAID" || existing.provider_ref) {
      // Settled, or a live gateway session already exists for this payment —
      // never create a second transaction for the same submission.
      return { externalId: existing.external_id, redirectUrl: null, configured: true, paid: existing.status === "PAID" };
    }
    // Orphaned PENDING row: a previous attempt inserted the record but the
    // gateway session was never created (transient Midtrans failure after the
    // insert). Reuse the SAME external_id and create the session now —
    // otherwise every retry silently returns "no redirect" and the employer
    // is stuck with no way to pay.
    externalId = existing.external_id;
  } else {
    externalId = `BKJ-${submissionId.slice(0, 8)}-${Date.now().toString(36)}`;

    const { error } = await supabaseAdmin.from("payments").insert({
      submission_id: submissionId,
      provider: getProvider().name,
      external_id: externalId,
      amount_idr: pricing.finalPrice,
      status: "PENDING",
    });
    if (error) throw new Error(`PAYMENT_RECORD_FAILED: ${error.message}`);
  }

  const configured = Boolean(process.env.MIDTRANS_SERVER_KEY);
  if (!configured) {
    return { externalId, redirectUrl: null, configured: false, paid: false };
  }

  // Prefer the live request origin (what the employer's browser is actually
  // using) so Midtrans finish redirects always land on the correct, current
  // domain. NEXT_PUBLIC_SITE_URL is only a fallback — a stale pinned
  // deployment URL there caused redirects to old deployments.
  const base =
    baseUrlOverride?.replace(/\/$/, "") ||
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "http://localhost:3000";
  const result = await getProvider().createPayment({
    externalId,
    amountIdr: pricing.finalPrice,
    customer: {
      name: submission.contact_name ?? undefined,
      email: submission.contact_email,
      phone: submission.contact_phone || undefined,
    },
    itemDetails: [
      { id: pkg.code, name: `Lowongan BaliKerja (${pkg.code})`, price: pricing.finalPrice, quantity: 1 },
    ],
    callbacks: { success: `${base}/manage/job/${managementToken ?? "pending"}`, failure: `${base}/manage/job/${managementToken ?? "pending"}` },
  });

  // Persist the provider session/transaction reference (§6, §77) — used later
  // for status reconciliation and refund calls.
  await supabaseAdmin
    .from("payments")
    .update({ provider_ref: result.providerRef })
    .eq("external_id", externalId);

  return { externalId, redirectUrl: result.redirectUrl, configured: true, paid: false };
}

/**
 * Settles an order whose total is zero — a free product or a 100% discount —
 * WITHOUT calling the payment gateway.
 *
 * The application is the source of truth here: the row is written to `payments`
 * as PENDING and immediately settled through the same shared routine the
 * Midtrans webhook uses, so the job/CV state machine, audit trail and emails are
 * identical to a paid order. `provider = 'internal'`, `amount_idr = 0` and
 * `is_free = true` mark it so reconciliation (§77) and refunds (§78) can skip it.
 *
 * Idempotent: an existing PENDING/PAID row for the same target is reused, so
 * retrying a free checkout never creates a duplicate payment.
 */
export async function settleZeroTotalPayment(params: {
  purpose: PaymentPurpose;
  submissionId?: string | null;
  cvDocumentId?: string | null;
}): Promise<{ externalId: string; alreadyPaid: boolean }> {
  const isCv = params.purpose === "cv_export";
  const targetId = (isCv ? params.cvDocumentId : params.submissionId) ?? "";
  if (!targetId) throw new Error("ZERO_TOTAL_TARGET_MISSING");

  const { data: existing } = await supabaseAdmin
    .from("payments")
    .select("id, external_id, status")
    .eq(isCv ? "cv_document_id" : "submission_id", targetId)
    .in("status", ["PENDING", "PAID"])
    .maybeSingle();

  if (existing) {
    if (existing.status !== "PAID") {
      await markPaymentPaid(existing.id, { free: true, rawPayload: zeroTotalPayload(params.purpose) });
    }
    return { externalId: existing.external_id, alreadyPaid: existing.status === "PAID" };
  }

  const externalId = `${isCv ? "BKC" : "BKF"}-${targetId.slice(0, 8)}-${Date.now().toString(36)}`;
  const { data: created, error } = await supabaseAdmin
    .from("payments")
    .insert({
      purpose: params.purpose,
      provider: "internal",
      external_id: externalId,
      amount_idr: 0,
      status: "PENDING",
      is_free: true,
      ...(isCv ? { cv_document_id: params.cvDocumentId } : { submission_id: params.submissionId }),
    })
    .select("id")
    .single();
  if (error || !created) throw new Error(`PAYMENT_RECORD_FAILED: ${error?.message}`);

  await markPaymentPaid(created.id, { free: true, rawPayload: zeroTotalPayload(params.purpose) });
  return { externalId, alreadyPaid: false };
}

function zeroTotalPayload(purpose: PaymentPurpose): Record<string, unknown> {
  return {
    free_checkout: true,
    reason: "zero_total",
    purpose,
    at: new Date().toISOString(),
  };
}

/**
 * Creates (or reuses) the payment for one CV export (spec §6).
 *
 * Free product / 100% discount → settled internally with the gateway bypassed.
 * Otherwise a Midtrans Snap session is created with the CV's private token in
 * the finish callback, so the buyer lands back on their own CV.
 */
export async function createCvExportPayment(
  cvDocumentId: string,
  baseUrlOverride?: string,
): Promise<PaymentInitResult> {
  const { data: doc } = await supabaseAdmin
    .from("cv_documents")
    .select("id, status, private_token, contact_email")
    .eq("id", cvDocumentId)
    .maybeSingle();
  if (!doc) throw new Error("CV_NOT_FOUND");

  // Already bought — never charge twice.
  if (doc.status === "PURCHASED") {
    const { data: paid } = await supabaseAdmin
      .from("payments")
      .select("external_id")
      .eq("cv_document_id", cvDocumentId)
      .eq("status", "PAID")
      .maybeSingle();
    return { externalId: paid?.external_id ?? "", redirectUrl: null, configured: true, paid: true };
  }

  // Price always comes from the DB row (§54), never from the client.
  const pricing = await getCvExportPricing();
  if (!pricing) throw new Error("CV_PRODUCT_NOT_FOUND");

  if (pricing.finalPrice <= 0) {
    const settled = await settleZeroTotalPayment({ purpose: "cv_export", cvDocumentId });
    return { externalId: settled.externalId, redirectUrl: null, configured: true, paid: true };
  }

  const { data: existing } = await supabaseAdmin
    .from("payments")
    .select("external_id, provider_ref, status")
    .eq("cv_document_id", cvDocumentId)
    .in("status", ["PENDING", "PAID"])
    .maybeSingle();

  let externalId: string;
  if (existing) {
    if (existing.status === "PAID" || existing.provider_ref) {
      return {
        externalId: existing.external_id,
        redirectUrl: null,
        configured: true,
        paid: existing.status === "PAID",
      };
    }
    // Orphaned PENDING row (insert succeeded, session never created) — reuse the
    // same order id so a retry cannot accumulate duplicate payments.
    externalId = existing.external_id;
  } else {
    externalId = `BKC-${cvDocumentId.slice(0, 8)}-${Date.now().toString(36)}`;
    const { error } = await supabaseAdmin.from("payments").insert({
      purpose: "cv_export",
      cv_document_id: cvDocumentId,
      provider: getProvider().name,
      external_id: externalId,
      amount_idr: pricing.finalPrice,
      status: "PENDING",
    });
    if (error) throw new Error(`PAYMENT_RECORD_FAILED: ${error.message}`);
  }

  if (!process.env.MIDTRANS_SERVER_KEY) {
    return { externalId, redirectUrl: null, configured: false, paid: false };
  }

  // Prefer the live request origin so the finish redirect returns to the domain
  // the buyer is actually on.
  const base =
    baseUrlOverride?.replace(/\/$/, "") ||
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "http://localhost:3000";
  const finish = `${base}/cv/${doc.private_token}`;

  const result = await getProvider().createPayment({
    externalId,
    amountIdr: pricing.finalPrice,
    customer: {
      email: doc.contact_email || "no-reply@bali-kerja.com",
    },
    itemDetails: [{ id: pricing.code, name: "CV BaliKerja (PDF)", price: pricing.finalPrice, quantity: 1 }],
    callbacks: { success: finish, failure: finish },
  });

  await supabaseAdmin.from("payments").update({ provider_ref: result.providerRef }).eq("external_id", externalId);

  return { externalId, redirectUrl: result.redirectUrl, configured: true, paid: false };
}
