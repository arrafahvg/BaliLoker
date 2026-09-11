import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getProvider } from "@/lib/payment/service";
import type { NormalizedWebhook } from "@/lib/payment/provider";
import { sendManageLinkEmail } from "@/lib/email/notifications";

/**
 * Webhook application + refund requests (spec §6, §44, §77, §78).
 * Idempotency: each webhook row is processed at most once via an atomic
 * conditional update (second delivery sees zero claimed rows).
 */

/** Maps a normalized webhook event to payment_status. */
function paymentStatusFor(event: NormalizedWebhook["event"]) {
  switch (event) {
    case "PAYMENT_PAID": return "PAID" as const;
    case "PAYMENT_FAILED": return "FAILED" as const;
    case "PAYMENT_EXPIRED": return "EXPIRED" as const;
    case "PAYMENT_CANCELLED": return "CANCELLED" as const;
    case "REFUND_COMPLETED": return "REFUNDED" as const;
    default: return null;
  }
}

/**
 * Processes a verified webhook exactly once. Returns "processed" on first
 * delivery, "duplicate" when the row was already claimed.
 */
export async function applyWebhook(
  webhookRowId: string,
  event: NormalizedWebhook,
): Promise<"processed" | "duplicate"> {
  const { data: claimed } = await supabaseAdmin
    .from("payment_webhooks")
    .update({ processed_at: new Date().toISOString() })
    .eq("id", webhookRowId)
    .is("processed_at", null)
    .select("id")
    .single();

  if (!claimed) return "duplicate";

  const newStatus = paymentStatusFor(event.event);
  if (!newStatus) return "processed";

  const { data: payment } = await supabaseAdmin
    .from("payments")
    .select("id, job_submissions(job_id)")
    .eq("external_id", event.externalId)
    .single();
  if (!payment) return "processed"; // unknown order — recorded for reconciliation

  await supabaseAdmin
    .from("payments")
    .update({
      status: newStatus,
      raw_payload: event.raw,
      ...(event.event === "PAYMENT_PAID"
        ? { paid_at: new Date().toISOString(), transaction_id: String((event.raw as { transaction_id?: string }).transaction_id ?? "").trim() || null }
        : {}),
    })
    .eq("id", payment.id);

  const rawSub = payment.job_submissions as
    | { job_id: string }
    | { job_id: string }[]
    | undefined;
  // job_submissions is one-to-one, so Supabase returns an object not an array.
  const jobId = Array.isArray(rawSub) ? rawSub[0]?.job_id : rawSub?.job_id;

  // Job state machine (§6): PAID → moderation queue.
  if (event.event === "PAYMENT_PAID" && jobId) {
    await supabaseAdmin
      .from("jobs")
      .update({ status: "PENDING_REVIEW" })
      .eq("id", jobId)
      .eq("status", "PENDING_PAYMENT");

    // Manage-link email (§37), sent only now — payment has settled. This is the
    // sole trigger (kept at submission time was removed) so an employer who
    // never pays never receives it. Dedupe (per token) guards idempotency.
    try {
      await sendManageLinkEmail(jobId);
    } catch (err) {
      console.error("MANAGE_LINK_EMAIL_WEBHOOK_TRIGGER_FAILED:", err);
    }
  }

  // Refund finalization (§78): status row completed; job REJECTED was already
  // set by the admin action that requested the refund.
  if (event.event === "REFUND_COMPLETED") {
    await supabaseAdmin
      .from("refunds")
      .update({ status: "COMPLETED" })
      .eq("external_id", String((event.raw as { refund_key?: string }).refund_key ?? event.externalId));
  }

  // Refund failed at the provider (§9): keep the payment in REFUND_REQUESTED
  // so the reconciliation view surfaces it for manual handling.
  if (event.event === "REFUND_FAILED") {
    await supabaseAdmin
      .from("refunds")
      .update({ status: "FAILED" })
      .eq("external_id", String((event.raw as { refund_key?: string }).refund_key ?? event.externalId));
  }

  return "processed";
}

/** Called by admin rejection: request refund for a PAID payment (§6, §9, §78). */
export async function requestRefundForPayment(
  paymentId: string,
  reason = "job_rejected",
): Promise<{ requested: boolean; externalId?: string }> {
  const { data: payment } = await supabaseAdmin
    .from("payments")
    .select("id, provider, external_id, provider_ref, transaction_id, amount_idr, status")
    .eq("id", paymentId)
    .single();

  if (!payment || payment.status !== "PAID") return { requested: false };

  // Duplicate-refund guard (§78): one refund per payment.
  const { data: existing } = await supabaseAdmin
    .from("refunds")
    .select("external_id, status")
    .eq("payment_id", paymentId)
    .maybeSingle();
  if (existing) return { requested: false, externalId: existing.external_id };

  const refundExternalId = `RF-${payment.external_id}`;

  // §9 state machine: REFUND_PENDING (REQUESTED) → PROCESSING → REFUNDED
  // (COMPLETED via webhook) | FAILED. When the provider is not configured or
  // refuses, the row stays REQUESTED so the reconciliation view (§78) can
  // surface it for manual handling — never silently "completed".
  await supabaseAdmin.from("refunds").insert({
    payment_id: paymentId,
    provider: payment.provider,
    external_id: refundExternalId,
    amount_idr: payment.amount_idr,
    reason,
    status: "REQUESTED",
  });
  await supabaseAdmin.from("payments").update({ status: "REFUND_REQUESTED" }).eq("id", paymentId);

  const provider = getProvider();
  if (!provider.refundPayment) return { requested: true, externalId: refundExternalId };

  try {
    const result = await provider.refundPayment!({
      externalId: payment.external_id,
      transactionId: payment.transaction_id,
      refundId: refundExternalId,
      amountIdr: payment.amount_idr,
      reason,
      requireSettlementCheck: true,
    });
    if (result.accepted) {
      await supabaseAdmin
        .from("refunds")
        .update({ status: "PROCESSING" })
        .eq("external_id", refundExternalId)
        .eq("status", "REQUESTED");
    }
    // Capture the provider decision (settlement denial or challenge) for the
    // reconciliation view (§78) — never silently "completed".
    if (result.message) {
      await supabaseAdmin
        .from("refunds")
        .update({ raw_payload: { decision: result.message, settled: result.settled } })
        .eq("external_id", refundExternalId);
    }
    // Not accepted (not settled / challenge / manual approval): stays REQUESTED
    // for reconciliation.
    if (!result.accepted && result.message) {
      const msg = result.message;
      const isNotFound = msg.includes("not found on the Midtrans");
      const isChallenge = msg.includes("challenge");
      // Not settled / refused (412): the correct money-back path is a gateway
      // cancellation (void). Funds return to the payer either way — via auth
      // reversal for cards, balance reversal for e-wallets/QRIS.
      if (!isNotFound && !isChallenge && provider.cancelPayment) {
        const cancel = await provider.cancelPayment(payment.external_id);
        if (cancel.ok) {
          await supabaseAdmin
            .from("refunds")
            .update({
              status: "COMPLETED",
              raw_payload: { decision: "Funds returned to payer via gateway cancellation (void).", cancelled: true },
            })
            .eq("external_id", refundExternalId);
          await supabaseAdmin
            .from("payments")
            .update({ status: "CANCELLED", updated_at: new Date().toISOString() })
            .eq("id", paymentId);
          return { requested: true, externalId: refundExternalId };
        }
      }
    }
  } catch (err) {
    console.error(`REFUND_PROVIDER_FAILED ${refundExternalId}:`, err);
  }

  return { requested: true, externalId: refundExternalId };
}
