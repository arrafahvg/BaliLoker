import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getProvider } from "@/lib/payment/service";
import { markPaymentPaid } from "@/lib/payment/settle";
import type { PaymentStatus } from "@/types/database";

/**
 * Customer-facing payment reconciliation (spec §77 "check status").
 *
 * The webhook is near real-time but best-effort (a lost callback, a browser that
 * reloads a cached page, or a payment settled just before the page re-renders can
 * all leave a PENDING row and a PENDING_PAYMENT job). This routine asks the
 * GATEWAY for the truth and, when it has actually settled, settles locally through
 * the SAME path the webhook uses (`markPaymentPaid`) so emails, the job->queue
 * transition and the CV->PURCHASED flip can never drift apart.
 *
 * It mirrors what `reconcilePaymentAction` does in the admin panel, but is callable
 * from token-gated customer endpoints and never touches the moderation queue for
 * something the payer did not ask for.
 */

export interface ReconcileConfig {
  submissionId?: string;
  cvDocumentId?: string;
  /** Reconcile the N most recent rows (default 1). Bounded so a pathological
   *  history of abandoned orders cannot trigger many gateway round-trips. */
  depth?: number;
}

export interface ReconcileOutcome {
  /** Id of the payment row that was decided. */
  paymentId: string | null;
  /** Gateway order id that was queried. */
  externalId: string | null;
  /** What the gateway (or local state) reported. */
  gatewayStatus: string;
  /** `payments.status` after reconciliation. */
  internalStatus: PaymentStatus;
  /** True when this call rewrote the internal status. */
  changed: boolean;
  /** True when the payment is settled/paid right now. */
  settled: boolean;
  /** True when the local settlement routine accepted the update. */
  applied: boolean;
  /** Stable code for the caller (logging / error messaging). */
  code: string;
}

function terminalize(
  gatewayStatus: string,
): { next: PaymentStatus; code: string } | null {
  switch (gatewayStatus) {
    case "expire":
      return { next: "EXPIRED", code: "EXPIRED_ON_GATEWAY" };
    case "cancel":
      return { next: "CANCELLED", code: "CANCELLED_ON_GATEWAY" };
    case "deny":
    case "failure":
      return { next: "FAILED", code: "FAILED_ON_GATEWAY" };
    default:
      return null;
  }
}

export async function reconcileLatestPayment(
  config: ReconcileConfig,
): Promise<ReconcileOutcome> {
  const isCv = "cvDocumentId" in config;
  const col = isCv ? "cv_document_id" : "submission_id";
  const val = isCv ? config.cvDocumentId : config.submissionId;
  const depth = Math.max(1, Math.min(config.depth ?? 1, 5));

  if (!val) {
    return {
      paymentId: null, externalId: null, gatewayStatus: "none",
      internalStatus: "PENDING", changed: false, settled: false, applied: false,
      code: "NO_TARGET",
    };
  }

  const { data: rows } = await supabaseAdmin
    .from("payments")
    .select("id, external_id, provider, status, purpose, submission_id, cv_document_id")
    .eq(col, String(val))
    .order("created_at", { ascending: false })
    .limit(depth);

  if (!rows || rows.length === 0) {
    return {
      paymentId: null, externalId: null, gatewayStatus: "none",
      internalStatus: "PENDING", changed: false, settled: false, applied: false,
      code: "NO_PAYMENT",
    };
  }

  // Walk newest→oldest and stop at the first row that can be decided locally or
  // settles on the gateway. This keeps "change payment method" histories sane:
  // an old CANCELLED row is skipped in favour of the newest PENDING one.
  for (const row of rows as {
    id: string; external_id: string; provider: string | null; status: string;
    purpose: string | null; submission_id: string | null; cv_document_id: string | null;
  }[]) {
    if (row.status === "PAID") {
      return {
        paymentId: row.id, externalId: row.external_id, gatewayStatus: "local_paid",
        internalStatus: "PAID", changed: false, settled: true, applied: true,
        code: "ALREADY_PAID",
      };
    }

    if (row.status === "PENDING") {
      const provider = getProvider();
      if (!provider.getStatus) {
        return {
          paymentId: row.id, externalId: row.external_id, gatewayStatus: "unsupported",
          internalStatus: "PENDING", changed: false, settled: false, applied: false,
          code: "PROVIDER_NO_STATUS_LOOKUP",
        };
      }

      let status;
      try {
        status = await provider.getStatus(row.external_id);
      } catch {
        return {
          paymentId: row.id, externalId: row.external_id, gatewayStatus: "error",
          internalStatus: "PENDING", changed: false, settled: false, applied: false,
          code: "GATEWAY_ERROR",
        };
      }

      const gatewayStatus = status.transactionStatus;
      if (gatewayStatus === "unconfigured") {
        return {
          paymentId: row.id, externalId: row.external_id, gatewayStatus,
          internalStatus: "PENDING", changed: false, settled: false, applied: false,
          code: "UNCONFIGURED",
        };
      }
      if (gatewayStatus === "not_found") {
        return {
          paymentId: row.id, externalId: row.external_id, gatewayStatus,
          internalStatus: "PENDING", changed: false, settled: false, applied: false,
          code: "NOT_FOUND",
        };
      }

      // Money arrived? Settle through the canonical path (same as the webhook).
      const fraud = (status.fraudStatus ?? "accept").toLowerCase();
      const settledOnGateway =
        (gatewayStatus === "settlement" || gatewayStatus === "capture") &&
        fraud !== "deny" &&
        fraud !== "challenge";

      if (settledOnGateway) {
        const applied = await markPaymentPaid(row.id, {
          transactionId: status.transactionId ?? null,
          rawPayload: status.raw ?? { reconciled_from_status_check: gatewayStatus },
        });
        return {
          paymentId: row.id, externalId: row.external_id, gatewayStatus,
          internalStatus: "PAID", changed: true, settled: true, applied,
          code: applied ? "SETTLED" : "SETTLE_FAILED",
        };
      }

      // Gateway confirms a terminal state that we still hold as PENDING → align.
      const terminal = terminalize(gatewayStatus);
      if (terminal) {
        const { error } = await supabaseAdmin
          .from("payments")
          .update({
            status: terminal.next,
            raw_payload: status.raw ?? { reconciled_from_status_check: gatewayStatus },
            updated_at: new Date().toISOString(),
          })
          .eq("id", row.id);
        const ok = !error;
        return {
          paymentId: row.id, externalId: row.external_id, gatewayStatus,
          internalStatus: terminal.next, changed: ok, settled: false, applied: ok,
          code: ok ? terminal.code : ("TERMINAL_UPDATE_FAILED" as string),
        };
      }

      // Still genuinely pending on the gateway.
      return {
        paymentId: row.id, externalId: row.external_id, gatewayStatus,
        internalStatus: "PENDING", changed: false, settled: false, applied: true,
        code: "STILL_PENDING",
      };
    }

    // A terminal row (CANCELLED/EXPIRED/FAILED): this one is not checkable, so if
    // there is nothing newer to decide we simply report its current local state.
    return {
      paymentId: row.id, externalId: row.external_id,
      gatewayStatus: row.status.toLowerCase(),
      internalStatus: row.status as PaymentStatus,
      changed: false, settled: false, applied: true,
      code: "TERMINAL_LOCALLY",
    };
  }

  return {
    paymentId: null, externalId: null, gatewayStatus: "none",
    internalStatus: "PENDING", changed: false, settled: false, applied: false,
    code: "NO_DECISION",
  };
}

/**
 * The single payment to display for a submission/CV — the settled one if any,
 * otherwise the newest row. Fixes a stale read after "change payment method"
 * where `payments[0]` is an old CANCELLED row while a PAID row exists.
 */
export interface PaymentLike {
  id?: string;
  status: string;
  created_at?: string | null;
}

export function pickPrimaryPayment<T extends PaymentLike>(
  rows: T[] | T | null | undefined,
): T | null {
  if (!rows) return null;
  const list = Array.isArray(rows) ? rows : [rows];
  if (list.length === 0) return null;
  const paid = list.find((r) => r.status === "PAID");
  if (paid) return paid;
  return [...list].sort((a, b) =>
    String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")),
  )[0];
}