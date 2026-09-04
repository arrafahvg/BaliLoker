import "server-only";
import { createHash } from "node:crypto";
import type {
  CreatePaymentInput,
  CreatePaymentResult,
  GatewayStatusResult,
  NormalizedWebhook,
  PaymentProvider,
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

function serverKey(): string {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key) throw new Error("MIDTRANS_NOT_CONFIGURED");
  return key;
}

function host(): string {
  const env = process.env.MIDTRANS_ENVIRONMENT === "production" ? "production" : "sandbox";
  return HOSTS[env];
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
      throw new Error(`MIDTRANS_CREATE_FAILED: ${res.status} ${text}`);
    }

    const data = (await res.json()) as { redirect_url: string; token: string };
    return { redirectUrl: data.redirect_url, providerRef: data.token };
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
    const res = await fetch(`${host()}/v2/${externalId}/status`, {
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
      };
    }
    const data = (await res.json()) as Record<string, unknown>;
    return {
      transactionStatus: String(data.transaction_status ?? ""),
      statusCode: data.status_code ? String(data.status_code) : undefined,
      paymentType: data.payment_type ? String(data.payment_type) : undefined,
      grossAmount: data.gross_amount ? String(data.gross_amount) : undefined,
      settlementTime: data.settlement_time ? String(data.settlement_time) : undefined,
      fraudStatus: data.fraud_status ? String(data.fraud_status) : undefined,
      statusMessage: data.status_message ? String(data.status_message) : undefined,
      raw: data,
    };
  },

  async refundPayment(externalId: string, refundId: string, amountIdr: number, reason: string): Promise<boolean> {
    // Midtrans Refund API — full refund (§9): POST /v2/{order_id}/refund.
    // refund_key makes the refund idempotent on the provider side (§78).
    const res = await fetch(`${host()}/v2/${externalId}/refund`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: authHeader(),
      },
      body: JSON.stringify({ refund_key: refundId, amount: String(amountIdr), reason }),
    });

    // 402/403 etc. → provider refuses (e.g. settlement not yet finalized):
    // surface as manual handling rather than retrying blindly.
    if (!res.ok) throw new Error(`MIDTRANS_REFUND_FAILED: ${res.status} ${await res.text()}`);

    const data = (await res.json()) as { status_code?: string; refund_status?: string; transaction_status?: string };
    // 200 + refund accepted ("success" | "pending" | "challenge").
    if (data.status_code !== "200") throw new Error(`MIDTRANS_REFUND_REJECTED: ${data.status_code}`);
    // "challenge" needs manual approval in the Midtrans dashboard → keep as
    // PROCESSING so reconciliation (§78) surfaces it, never auto-marked done.
    return data.refund_status !== "challenge";
  },
};
