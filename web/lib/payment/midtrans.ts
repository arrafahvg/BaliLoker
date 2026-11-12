import "server-only";
import { createHash } from "node:crypto";
import type {
  CancelResult,
  CreatePaymentInput,
  CreatePaymentResult,
  GatewayStatusResult,
  NormalizedWebhook,
  PaymentProvider,
  RefundInput,
  RefundResult,
  WebhookEvent,
} from "@/lib/payment/provider";

/**
 * Midtrans Snap implementation of PaymentProvider (spec §5, §6).
 * Docs: https://docs.midtrans.com/reference/snap-api
 *
 * Env:
 *   MIDTRANS_SERVER_KEY     — server key (sandbox or production per MIDTRANS_ENVIRONMENT)
 *   MIDTRANS_CLIENT_KEY     — client key (frontend snap.js, when used)
 *   MIDTRANS_ENVIRONMENT    — sandbox | production (§81)
 */

const HOSTS = {
  sandbox: "https://app.sandbox.midtrans.com",
  production: "https://app.midtrans.com",
} as const;

// The v2 REST API (status, refund) lives on api.* — NOT on the Snap host (app.*).
// Querying app.sandbox.midtrans.com/v2/... returns 404 "not found" even for
// perfectly valid transactions, which previously broke reconciliation/refunds.
const API_HOSTS = {
  sandbox: "https://api.sandbox.midtrans.com",
  production: "https://api.midtrans.com",
} as const;

function serverKey(): string {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key) throw new Error("MIDTRANS_NOT_CONFIGURED");
  // Stray whitespace (e.g. a CRLF from a Windows terminal paste) makes Midtrans
  // reject the Basic-auth header with 401 — trim defensively.
  return key.trim();
}

function host(): string {
  const env = process.env.MIDTRANS_ENVIRONMENT === "production" ? "production" : "sandbox";
  return HOSTS[env];
}

function apiHost(): string {
  const env = process.env.MIDTRANS_ENVIRONMENT === "production" ? "production" : "sandbox";
  return API_HOSTS[env];
}

function authHeader(): string {
  return `Basic ${Buffer.from(`${serverKey()}:`).toString("base64")}`;
}

/** sha512(order_id + status_code + gross_amount + server_key) — Midtrans rule. */
function expectedSignature(orderId: string, statusCode: string, grossAmount: string): string {
  return createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}${serverKey()}`)
    .digest("hex");
}

function mapEvent(statusCode: string, transactionStatus: string, fraudStatus: string): WebhookEvent {
  if (transactionStatus === "settlement" && fraudStatus === "accept") return "PAYMENT_PAID";
  if (transactionStatus === "capture" && fraudStatus === "accept") return "PAYMENT_PAID";
  if (transactionStatus === "pending") return "PAYMENT_PENDING";
  if (transactionStatus === "deny" || transactionStatus === "failure") return "PAYMENT_FAILED";
  if (transactionStatus === "expire") return "PAYMENT_EXPIRED";
  if (transactionStatus === "cancel") return "PAYMENT_CANCELLED";
  if (transactionStatus === "refund" || statusCode === "200") {
    if (transactionStatus.startsWith("refund")) return "REFUND_COMPLETED";
  }
  return "UNHANDLED";
}

export const midtransProvider: PaymentProvider = {
  name: "midtrans",

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const res = await fetch(`${host()}/snap/v1/transactions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: authHeader(),
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: input.externalId,
          gross_amount: input.amountIdr,
        },
        item_details: input.itemDetails,
        customer_details: {
          first_name: input.customer.name ?? "Poster",
          email: input.customer.email,
          phone: input.customer.phone || undefined,
        },
        callbacks: {
          finish: input.callbacks.success,
          error: input.callbacks.failure,
        },
        // Expiry: 1 day to complete payment (draft job expires with it)
        expiry: { unit: "day", duration: 1 },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      // Ops hint: Midtrans keys are self-identifying by prefix (sandbox keys
      // start with "SB-Mid-server-", production with "Mid-server-"). A 401 here
      // is almost always a sandbox key pointing at the production host (or
      // vice versa) — surface the mismatch without exposing the key itself.
      const key = process.env.MIDTRANS_SERVER_KEY ?? "";
      const keyLooksLike = key.startsWith("SB-Mid-") ? "sandbox" : key.startsWith("Mid-") ? "production" : "unknown";
      const envLooksLike = process.env.MIDTRANS_ENVIRONMENT === "production" ? "production" : "sandbox";
      throw new Error(`MIDTRANS_CREATE_FAILED: ${res.status} ${text} [key looks like: ${keyLooksLike}, MIDTRANS_ENVIRONMENT: ${envLooksLike}]`);
    }

    const data = (await res.json()) as { redirect_url: string; token: string };
    return { redirectUrl: data.redirect_url, providerRef: data.token };
  },

  /**
   * Rebuild the hosted Snap page for an existing token. Snap's redirect URL is
   * deterministic, so a customer who closed the payment tab can be handed the
   * same (still valid) page again — the alternative was "no link at all".
   */
  resumeUrl(providerRef: string): string {
    return `${host()}/snap/v4/redirection/${providerRef}`;
  },

  async parseWebhook(rawBody: string): Promise<NormalizedWebhook> {
    const payload = JSON.parse(rawBody) as Record<string, string>;

    const orderId = String(payload.order_id ?? "");
    const statusCode = String(payload.status_code ?? "");
    const grossAmount = String(payload.gross_amount ?? "");
    const signature = String(payload.signature_key ?? "");

    // Signature verification (§44) — reject forgeries early.
    if (!orderId || expectedSignature(orderId, statusCode, grossAmount) !== signature) {
      throw new Error("MIDTRANS_INVALID_SIGNATURE");
    }

    return {
      externalId: orderId,
      event: mapEvent(
        statusCode,
        String(payload.transaction_status ?? ""),
        String(payload.fraud_status ?? ""),
      ),
      raw: payload,
      grossAmount,
      statusEvent: String(payload.transaction_status ?? ""),
    };
  },

  async getStatus(externalId: string): Promise<GatewayStatusResult> {
    if (!process.env.MIDTRANS_SERVER_KEY) {
      return {
        transactionStatus: "unconfigured",
        statusMessage: "Midtrans server key not configured in environment",
      };
    }
    const res = await fetch(`${apiHost()}/v2/${externalId}/status`, {
      headers: { Accept: "application/json", Authorization: authHeader() },
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      let errMsg = `HTTP ${res.status}`;
      try {
        const json = JSON.parse(errText);
        if (json.status_message) errMsg = json.status_message;
      } catch {
        // ignore
      }
      return {
        transactionStatus: res.status === 404 ? "not_found" : "error",
        statusCode: String(res.status),
        statusMessage: errMsg,
        gatewayEnvironment: process.env.MIDTRANS_ENVIRONMENT === "production" ? "production" : "sandbox",
      };
    }
    const data = (await res.json()) as Record<string, unknown>;
    return {
      transactionStatus: String(data.transaction_status ?? ""),
      transactionId: data.transaction_id ? String(data.transaction_id) : undefined,
      statusCode: data.status_code ? String(data.status_code) : undefined,
      paymentType: data.payment_type ? String(data.payment_type) : undefined,
      grossAmount: data.gross_amount ? String(data.gross_amount) : undefined,
      settlementTime: data.settlement_time ? String(data.settlement_time) : undefined,
      fraudStatus: data.fraud_status ? String(data.fraud_status) : undefined,
      statusMessage: data.status_message ? String(data.status_message) : undefined,
      raw: data,
    };
  },

  async refundPayment(input: RefundInput): Promise<RefundResult> {
    // Settlement pre-check (§9, §78): Midtrans only refunds SETTLED transactions.
    // Querying first lets us return a clear message instead of a 404/Invalid Refund.
    if (input.requireSettlementCheck) {
      const status = await this.getStatus!(input.transactionId || input.externalId);
      const isSettled =
        status.transactionStatus === "settlement" ||
        status.transactionStatus === "capture" ||
        status.transactionStatus === "partial_refund" ||
        status.transactionStatus === "refund";
      if (!isSettled) {
        return {
          accepted: false,
          settled: false,
          message: status.transactionStatus === "not_found"
            ? `Transaction ${input.externalId} was not found on the Midtrans ${status.gatewayEnvironment ?? "sandbox"} environment — it may have been created with a different key, or never settled. (gateway: not_found)`
            : `Payment is not settled yet (Midtrans status: "${status.transactionStatus}"). Refund is only possible after settlement is confirmed.`,
        };
      }
      // Also capture the real transaction id for the request if status returned it.
      if (status.transactionId && !input.transactionId) {
        input = { ...input, transactionId: status.transactionId };
      }
    }

    // Prefer Midtrans' transaction_id when we have it — it uniquely identifies the
    // transaction in the /v2 environment. Fall back to our order_id.
    const target = input.transactionId || input.externalId;
    const res = await fetch(`${apiHost()}/v2/${target}/refund`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: authHeader(),
      },
      body: JSON.stringify({ refund_key: input.refundId, amount: String(input.amountIdr), reason: input.reason }),
    });

    // 402/403 etc. → provider refuses. Common case: transaction is captured
    // ("Success" on the dashboard) but settlement hasn't finalized yet, so the
    // gateway only allows cancel, not refund. Surface as a clear manual note.
    if (!res.ok) {
      const text = await res.text();
      // 416: a previous refund for this transaction is still being processed (§2).
      // Retry after a short delay using the same refund_key/idempotency key, or
      // call the Status API to verify completion.
      if (res.status === 416) {
        return {
          accepted: false,
          settled: false,
          message: `Midtrans refund still in progress (HTTP 416): ${text.slice(0, 200)}. Retry after a short delay using the same refund key, or call the Status API to verify if the refund has completed.`,
        };
      }
      return {
        accepted: false,
        settled: false,
        message: `Midtrans refused the refund (HTTP ${res.status}). If the transaction shows "Success"/capture on the Midtrans dashboard but is not settled yet, the refund can only be processed after settlement — otherwise use Cancel on the dashboard and mark this refund manually. (${text.slice(0, 200)})`,
      };
    }

    const data = (await res.json()) as { status_code?: string; refund_status?: string; transaction_status?: string; status_message?: string };
    // 200 + refund accepted ("success" | "pending" | "challenge").
    if (data.status_code !== "200") {
      // 416: a previous refund for this transaction is still being processed (§2).
      // Retry after a short delay using the same refund_key/idempotency key, or
      // call the Status API to verify completion.
      if (data.status_code === "416") {
        return {
          accepted: false,
          settled: false,
          message: `Midtrans refund still in progress (416): ${data.status_message ?? "Previous refund request is still on process, please try again."}. Retry after a short delay using the same refund key, or call the Status API to verify if the refund has completed.`,
        };
      }
      // 412: gateway refuses the refund in the current state — typical causes:
      // the transaction was already refunded, a refund is pending, or the
      // payment method only allows refund after settlement (or cancel only).
      if (data.status_code === "412") {
        return {
          accepted: false,
          settled: false,
          message:
            "Midtrans refused this refund (412). The transaction may already be refunded, have a pending refund, or its payment method only allows refund after settlement (or cancel). Run Reconcile to re-check; if the money was returned manually (e.g. dashboard Cancel/transfer), use Mark as manually completed.",
        };
      }
      return {
        accepted: false,
        settled: false,
        message: `Midtrans returned status_code ${data.status_code ?? "unknown"} for the refund request. Run Reconcile to verify the transaction state, or handle manually.`,
      };
    }
    // "challenge" needs manual approval in the Midtrans dashboard → keep as
    // PROCESSING so reconciliation (§78) surfaces it, never auto-marked done.
    const accepted = data.refund_status !== "challenge";
    return { accepted, settled: true, message: accepted ? "Refund submitted to gateway." : "Refund requires manual approval (challenge)." };
  },

  async cancelPayment(externalId: string): Promise<CancelResult> {
    const res = await fetch(`${apiHost()}/v2/${externalId}/cancel`, {
      method: "POST",
      headers: { Accept: "application/json", Authorization: authHeader() },
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const statusCode = String(data.status_code ?? res.status);
    const statusMessage = data.status_message ? String(data.status_message) : undefined;
    const transactionStatus = data.transaction_status ? String(data.transaction_status) : undefined;

    // Success: 200 with transaction_status "cancel". Also tolerate 412 when
    // the transaction is already cancelled — the end state is the same.
    if (statusCode === "200" || transactionStatus === "cancel") {
      return { ok: true, message: statusMessage ?? "Transaction cancelled on gateway." };
    }
    if (res.status === 412 && statusMessage?.toLowerCase().includes("canceled")) {
      return { ok: true, message: "Transaction was already cancelled on gateway." };
    }
    return {
      ok: false,
      message: `Gateway refused cancellation (status_code ${statusCode})${statusMessage ? `: ${statusMessage}` : ""}. If the transaction is already settled, use Retry to issue a proper refund instead.`,
    };
  },
};
