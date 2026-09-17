import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { midtransProvider } from "@/lib/payment/midtrans";
import { markPaymentPaid } from "@/lib/payment/settle";
import type { PaymentProvider } from "@/lib/payment/provider";
import { resolvePackagePricing } from "@/lib/package-promo";
import { getCvExportPricing } from "@/lib/cv/repository";
import type { PaymentPurpose, PaymentStatus } from "@/types/database";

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
  /**
   * Where to send the customer to pay. For a brand-new order this is a fresh
   * provider session; for an order that is still PENDING it is the SAME hosted
   * page reopened, so a buyer who closed the payment tab can always come back
   * and finish (or change their mind about the amount of progress they made).
   */
  redirectUrl: string | null;
  configured: boolean;
  /**
   * True when the order is already settled — either because it was paid
   * earlier, or because the total was 0 (free product / 100% discount) and the
   * gateway was bypassed entirely (spec §6).
   */
  paid: boolean;
}

/** Options shared by both checkout flows. */
export interface PaymentOptions {
  /**
   * "Change payment method": abandon the unfinished provider session and start a
   * brand-new order. Snap pins the chosen method once it exists (a Virtual
   * Account number or QRIS code cannot be switched in place), so a new order id
   * is the only honest way to switch.
   */
  restart?: boolean;
}

/** The payments row shape both flows need to decide resume vs. restart. */
interface ActivePaymentRow {
  id: string;
  external_id: string;
  provider: string | null;
  provider_ref: string | null;
  status: string;
}

/**
 * The hosted payment page for an EXISTING session, so an unfinished order is
 * never a dead end. Rebuilt from `payments.provider_ref` (the Snap token): Snap's
 * redirect URL is deterministic, which is why this needs no extra column.
 */
function resumeUrlFor(payment: { provider: string | null; provider_ref: string | null }): string | null {
  // Internally-settled (free) orders have no gateway page to reopen.
  if (!payment.provider || payment.provider === "internal") return null;
  if (!payment.provider_ref) return null;
  return getProvider().resumeUrl?.(String(payment.provider_ref)) ?? null;
}

/**
 * Abandons an unfinished provider session so the customer can start over with a
 * different payment method.
 *
 * Safety first, money second: the gateway is asked what actually happened before
 * anything is cancelled. If the payment settled already (webhook delayed or
 * lost), it is settled locally through the SAME routine the webhook uses instead
 * of being replaced — a resume/switch action must never charge twice.
 *
 * The cancellation itself is best-effort: a session on which no method was
 * chosen yet cannot be cancelled, and one that already expired does not need to
 * be (Midtrans also expires it by itself after the 1-day `expiry`).
 */
export async function abandonPendingPayment(payment: ActivePaymentRow): Promise<{ settled: boolean }> {
  const provider = getProvider();

  if (provider.getStatus) {
    try {
      const status = await provider.getStatus(payment.external_id);
      const fraud = (status.fraudStatus ?? "accept").toLowerCase();
      const moneyArrived =
        (status.transactionStatus === "settlement" || status.transactionStatus === "capture") &&
        fraud !== "deny" &&
        fraud !== "challenge";
      if (moneyArrived) {
        await markPaymentPaid(payment.id, {
          transactionId: status.transactionId ?? null,
          rawPayload: status.raw ?? { settled_from_resume_check: status.transactionStatus },
        });
        return { settled: true };
      }
    } catch {
      // Gateway unreachable — fall through to the best-effort cancel.
    }
  }

  try {
    await provider.cancelPayment?.(payment.external_id);
  } catch {
    // Best effort only: the order is abandoned locally either way, and the
    // gateway also expires it on its own.
  }

  const { data: cancelled } = await supabaseAdmin
    .from("payments")
    .update({ status: "CANCELLED", updated_at: new Date().toISOString() })
    .eq("id", payment.id)
    // Never downgrade a row that turned PAID (webhook) since the check above.
    .eq("status", "PENDING")
    .select("status")
    .maybeSingle();

  // The conditional update matched nothing: a webhook settled (or failed) this
  // payment between our status check and now. If the money arrived, report it as
  // settled so the caller never starts a second order — a double charge is the
  // one outcome this whole path exists to prevent.
  if (!cancelled) {
    const { data: fresh } = await supabaseAdmin
      .from("payments")
      .select("status")
      .eq("id", payment.id)
      .maybeSingle();
    if (fresh?.status === "PAID") return { settled: true };
  }

  return { settled: false };
}

export interface PendingPaymentInfo {
  externalId: string;
  status: PaymentStatus;
  amountIdr: number;
  paymentType: string | null;
  createdAt: string;
  /** Hosted page for the SAME order — null when there is nothing to reopen. */
  resumeUrl: string | null;
}

/**
 * The unfinished order for a target, if any — used to render the "finish or
 * change your payment" panel. Returns null when the order is settled or when the
 * previous attempt already expired/was cancelled (the customer then simply
 * starts a fresh order, which is the correct "retry" behaviour).
 */
export async function getPendingPayment(
  target: { submissionId: string } | { cvDocumentId: string },
): Promise<PendingPaymentInfo | null> {
  const isCv = "cvDocumentId" in target;
  const { data } = await supabaseAdmin
    .from("payments")
    .select("external_id, status, amount_idr, payment_type, created_at, provider, provider_ref")
    .eq(isCv ? "cv_document_id" : "submission_id", isCv ? target.cvDocumentId : target.submissionId)
    .eq("status", "PENDING")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data) return null;
  return {
    externalId: String(data.external_id),
    status: data.status as PaymentStatus,
    amountIdr: Number(data.amount_idr),
    paymentType: (data.payment_type as string | null) ?? null,
    createdAt: String(data.created_at),
    resumeUrl: resumeUrlFor({
      provider: (data.provider as string | null) ?? null,
      provider_ref: (data.provider_ref as string | null) ?? null,
    }),
  };
}

/**
 * Creates a provider transaction for a submission awaiting payment.
 * When the provider is not configured (local dev), records a PENDING payment
 * and returns redirectUrl null — the flow continues via manual moderation.
 */
export async function createProviderPayment(
  submissionId: string,
  baseUrlOverride?: string,
  opts: PaymentOptions = {},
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
  const { data: active } = await supabaseAdmin
    .from("payments")
    .select("id, external_id, provider, provider_ref, status")
    .eq("submission_id", submissionId)
    .in("status", ["PENDING", "PAID"])
    .maybeSingle();

  let existing: ActivePaymentRow | null = (active as ActivePaymentRow | null) ?? null;

  if (existing) {
    // Settled — never create a second transaction for the same submission.
    if (existing.status === "PAID") {
      return { externalId: existing.external_id, redirectUrl: null, configured: true, paid: true };
    }

    if (existing.provider_ref) {
      // A live gateway session exists. Reopen that same page so an employer who
      // closed the Snap tab still has a payment link (this used to return
      // `redirectUrl: null` and leave them with no way to pay at all).
      if (!opts.restart) {
        const resumeUrl = resumeUrlFor(existing);
        if (resumeUrl) {
          return { externalId: existing.external_id, redirectUrl: resumeUrl, configured: true, paid: false };
        }
      } else {
        // "Change payment method": abandon the session whose method is pinned…
        const abandoned = await abandonPendingPayment(existing);
        if (abandoned.settled) {
          return { externalId: existing.external_id, redirectUrl: null, configured: true, paid: true };
        }
        // …then fall through to a NEW row + NEW order id (a cancelled order id
        // cannot be reused at the gateway).
        existing = null;
      }
    }
  }

  let externalId: string;
  if (existing) {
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
  opts: PaymentOptions = {},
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

  const { data: active } = await supabaseAdmin
    .from("payments")
    .select("id, external_id, provider, provider_ref, status")
    .eq("cv_document_id", cvDocumentId)
    .in("status", ["PENDING", "PAID"])
    .maybeSingle();

  let existing: ActivePaymentRow | null = (active as ActivePaymentRow | null) ?? null;

  if (existing) {
    // Already bought — never charge twice.
    if (existing.status === "PAID") {
      return { externalId: existing.external_id, redirectUrl: null, configured: true, paid: true };
    }

    if (existing.provider_ref) {
      // The buyer closed the Snap tab mid-payment: reopen the SAME order so they
      // get a payment link back (this used to return `redirectUrl: null`, which
      // the editor surfaced as "could not start payment" — a dead end).
      if (!opts.restart) {
        const resumeUrl = resumeUrlFor(existing);
        if (resumeUrl) {
          return { externalId: existing.external_id, redirectUrl: resumeUrl, configured: true, paid: false };
        }
      } else {
        // "Change payment method" (e.g. they picked a Virtual Account and want
        // QRIS instead): abandon the pinned session, then start a fresh order.
        // A session that actually settled is settled locally instead, so this
        // can never produce a second charge.
        const abandoned = await abandonPendingPayment(existing);
        if (abandoned.settled) {
          return { externalId: existing.external_id, redirectUrl: null, configured: true, paid: true };
        }
        existing = null;
      }
    }
  }

  let externalId: string;
  if (existing) {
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
