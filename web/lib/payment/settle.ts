import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { newCvAccessExpiry } from "@/lib/cv/repository";
import {
  sendManageLinkEmail,
  sendCvExportReadyEmail,
  sendModerationNotificationEmail,
} from "@/lib/email/notifications";

/**
 * Shared "the payment is settled" routine (spec §6, §37, §77).
 *
 * This is the ONLY place that turns a payment into PAID and runs its
 * post-payment effects, so the Midtrans webhook and the internal zero-total
 * (free / 100% discount) checkout path can never drift apart.
 *
 * Effects by product (`payments.purpose`):
 *   - `job_post`   → job PENDING_PAYMENT → PENDING_REVIEW, then the management-link email
 *   - `cv_export`  → cv_documents → PURCHASED (+ purchased_at, + 30-day access_expires_at)
 *
 * Idempotent: re-settling the same payment rewrites the same values, the job
 * transition is guarded by `.eq("status", "PENDING_PAYMENT")`, and the
 * management-link email is deduped per token downstream.
 */

export interface SettlePaymentOptions {
  /** Gateway transaction id (Midtrans only). */
  transactionId?: string | null;
  /** Raw provider payload, stored for reconciliation (§77). */
  rawPayload?: Record<string, unknown>;
  /** True when the order was settled internally because the total was 0. */
  free?: boolean;
}

export async function markPaymentPaid(paymentId: string, opts: SettlePaymentOptions = {}): Promise<boolean> {
  const { data: payment } = await supabaseAdmin
    .from("payments")
    .select("id, purpose, submission_id, cv_document_id")
    .eq("id", paymentId)
    .maybeSingle();
  if (!payment) return false;

  const now = new Date().toISOString();

  const { error } = await supabaseAdmin
    .from("payments")
    .update({
      status: "PAID",
      paid_at: now,
      updated_at: now,
      ...(opts.transactionId ? { transaction_id: opts.transactionId } : {}),
      ...(opts.rawPayload ? { raw_payload: opts.rawPayload } : {}),
      ...(opts.free ? { is_free: true } : {}),
    })
    .eq("id", paymentId);
  if (error) {
    console.error("MARK_PAYMENT_PAID_FAILED:", error.message);
    return false;
  }

  if (payment.purpose === "cv_export") {
    if (payment.cv_document_id) {
      // Starts (or restarts) the 30-day paid access window (migration 021).
      await supabaseAdmin
        .from("cv_documents")
        .update({ status: "PURCHASED", purchased_at: now, updated_at: now, access_expires_at: newCvAccessExpiry(now) })
        .eq("id", payment.cv_document_id);

      // Deliver the private link (§37). For a free/zero-total order this email is
      // the ONLY way the owner keeps access, since there is no gateway receipt.
      try {
        await sendCvExportReadyEmail(String(payment.cv_document_id));
      } catch (err) {
        console.error("CV_EXPORT_EMAIL_SETTLE_TRIGGER_FAILED:", err);
      }
    }
    return true;
  }

  // Default: a job-post payment (purpose = 'job_post').
  if (!payment.submission_id) return true;
  // Two-step lookup (no embedded join) — robust against PostgREST FK hint names.
  const { data: submission } = await supabaseAdmin
    .from("job_submissions")
    .select("job_id")
    .eq("id", payment.submission_id)
    .maybeSingle();
  const jobId = submission?.job_id;
  if (!jobId) return true;

  // Job state machine (§6): PAID → moderation queue.
  await supabaseAdmin
    .from("jobs")
    .update({ status: "PENDING_REVIEW" })
    .eq("id", jobId)
    .eq("status", "PENDING_PAYMENT");

  // Manage-link email (§37) — sent only once payment has settled, so a free
  // order receives it immediately and an unpaid employer never does.
  try {
    await sendManageLinkEmail(jobId);
  } catch (err) {
    console.error("MANAGE_LINK_EMAIL_SETTLE_TRIGGER_FAILED:", err);
  }

  // Moderation notification (§37) — tells the admin a paid job is ready for
  // review, with a direct link to /admin/moderation. Fire-and-safe.
  try {
    await sendModerationNotificationEmail(jobId);
  } catch (err) {
    console.error("MODERATION_NOTIFY_SETTLE_TRIGGER_FAILED:", err);
  }

  return true;
}