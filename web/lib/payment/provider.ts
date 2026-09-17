
import "server-only";

/**
 * PaymentProvider abstraction (spec §5).
 * Midtrans is the first implementation; Xendit (or others) can be added by
 * implementing this interface — no call-site changes required.
 */

export interface CreatePaymentInput {
  /** Internal unique order id — also the idempotency key (§44, §77). */
  externalId: string;
  amountIdr: number;
  customer: { name?: string; email: string; phone?: string };
  itemDetails: { id: string; name: string; price: number; quantity: number }[];
  /** URLs the provider redirects back to / or notifies. */
  callbacks: { success?: string; failure?: string; notificationUrl?: string };
}

export interface CreatePaymentResult {
  /** Where to send the customer to complete payment. */
  redirectUrl: string;
  /** Provider-side session/token reference (Snap session token for Midtrans). */
  providerRef: string;
}

export type WebhookEvent =
  | "PAYMENT_PAID"
  | "PAYMENT_PENDING"
  | "PAYMENT_FAILED"
  | "PAYMENT_EXPIRED"
  | "PAYMENT_CANCELLED"
  | "REFUND_COMPLETED"
  | "REFUND_FAILED"
  | "UNHANDLED";

export interface NormalizedWebhook {
  externalId: string;
  event: WebhookEvent;
  /** Provider raw payload, stored for reconciliation (§77). */
  raw: Record<string, unknown>;
  /** gross amount as reported by provider (string, e.g. "5000.00"). */
  grossAmount: string;
  statusEvent: string;
}

export interface GatewayStatusResult {
  transactionStatus: string;
  transactionId?: string;
  statusCode?: string;
  paymentType?: string;
  grossAmount?: string;
  settlementTime?: string;
  fraudStatus?: string;
  statusMessage?: string;
  gatewayEnvironment?: string;
  raw?: Record<string, unknown>;
}

export interface RefundInput {
  /** Our provider order id (payment.external_id / BKJ-...). */
  externalId: string;
  /** Midtrans transaction_id when known — preferred key for /v2 refund. */
  transactionId?: string | null;
  /** Merchant refund reference (idempotency key, §78). */
  refundId: string;
  amountIdr: number;
  reason: string;
  /** When true, verify the transaction is settled before refunding. */
  requireSettlementCheck?: boolean;
}

export interface RefundResult {
  /** True when the provider accepted (will finalize via webhook). */
  accepted: boolean;
  /** Whether the gateway reported the transaction as settled. */
  settled?: boolean;
  /** Short message surfaced to the admin. */
  message?: string;
}

export interface CancelResult {
  /** True when the gateway cancelled/voided the transaction (funds returned). */
  ok: boolean;
  message?: string;
}

export interface PaymentProvider {
  readonly name: string;
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  /**
   * Verify the request is genuinely from the provider, then normalize it.
   * Throws on invalid signature (§44).
   */
  parseWebhook(rawBody: string, headers: Headers): Promise<NormalizedWebhook>;
  /** Optional: provider-side status lookup for reconciliation (§77). */
  getStatus?(externalId: string): Promise<GatewayStatusResult>;
  /**
   * URL of the hosted payment page for an EXISTING session ref, so a customer
   * who closed the gateway tab can be sent back to their unfinished payment
   * instead of being stuck with no link at all.
   *
   * Midtrans: the Snap token is permanent for the order, and its redirect URL is
   * deterministic (`{host}/snap/v4/redirection/{token}`), so it can be rebuilt
   * from `payments.provider_ref` without storing a second column.
   */
  resumeUrl?(providerRef: string): string;
  /**
   * Provider-side refund for a settled payment (§6, §9, §78).
   * May perform an optional settlement check first.
   */
  refundPayment?(input: RefundInput): Promise<RefundResult>;
  /**
   * Cancel/void a captured-but-not-settled transaction. Funds return to the
   * payer via auth reversal (cards) or balance reversal (e-wallets/QRIS).
   * This is the correct money-back path when settlement has not finalized —
   * Midtrans only allows true refunds after settlement.
   */
  cancelPayment?(externalId: string): Promise<CancelResult>;
}