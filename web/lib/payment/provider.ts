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
  customer: {
    name?: string;
    email: string;
    phone?: string;
  };
  itemDetails: {
    id: string;
    name: string;
    price: number;
    quantity: number;
  }[];
  /** URLs the provider redirects back to / notifies. */
  callbacks: {
    success?: string;
    failure?: string;
    /** Will be used for webhook registration in provider dashboards. */
    notificationUrl?: string;
  };
}

export interface CreatePaymentResult {
  /** Where to send the customer to complete payment. */
  redirectUrl: string;
  /** Provider-side transaction/token reference. */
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
  statusCode?: string;
  paymentType?: string;
  grossAmount?: string;
  settlementTime?: string;
  fraudStatus?: string;
  statusMessage?: string;
  raw?: Record<string, unknown>;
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
   * Provider-side refund for a settled payment (§6, §9, §78).
   * Returns true when the provider accepted the refund request (it will then
   * finalize asynchronously — the webhook marks the refund COMPLETED/FAILED).
   * Throw or return false when the refund must be handled manually.
   */
  refundPayment?(externalId: string, refundId: string, amountIdr: number, reason: string): Promise<boolean>;
}
