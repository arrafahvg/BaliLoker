import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { midtransProvider } from "@/lib/payment/midtrans";
import type { PaymentProvider } from "@/lib/payment/provider";
import { resolvePackagePricing } from "@/lib/package-promo";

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
      return { externalId: existing.external_id, redirectUrl: null, configured: false };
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
    return { externalId, redirectUrl: null, configured: false };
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

  return { externalId, redirectUrl: result.redirectUrl, configured: true };
}
