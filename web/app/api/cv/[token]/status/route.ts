import { NextResponse, type NextRequest } from "next/server";
import { getCvDocumentByToken } from "@/lib/cv/repository";
import { reconcileLatestPayment } from "@/lib/payment/reconcile";

/**
 * GET /api/cv/[token]/status — has this CV been purchased yet?
 *
 * Used by the editor after the buyer returns from Midtrans: the webhook may land
 * a moment later, so the client polls this until it flips to paid.
 *
 * Deliberately minimal: the token is the credential and the only thing returned
 * is a boolean, so nothing about the CV itself can leak through this endpoint.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const doc = await getCvDocumentByToken(token);
  if (!doc) return NextResponse.json({ error: "CV_NOT_FOUND" }, { status: 404 });
  return NextResponse.json({ paid: doc.status === "PURCHASED" });
}

/**
 * POST /api/cv/[token]/status — the buyer asks the gateway to re-check payment.
 *
 * Mirrors the admin reconcile (§77) but is token-gated and only settles through
 * the SAME path the webhook uses, so a payment that actually landed is flipped to
 * PURCHASED (and its email re-sent) even if the webhook callback was lost.
 * Returns { paid } so the checkout card can unlock Download immediately.
 *
 * Called by the "Check payment status" button when the auto-webhook hasn't fired.
 */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const doc = await getCvDocumentByToken(token);
  if (!doc) return NextResponse.json({ error: "CV_NOT_FOUND" }, { status: 404 });

  const outcome = await reconcileLatestPayment({ cvDocumentId: String(doc.id) });

  const fresh = await getCvDocumentByToken(token);
  const paid = fresh ? fresh.status === "PURCHASED" : outcome.settled;
  return NextResponse.json({
    paid,
    payment: {
      status: outcome.internalStatus,
      settled: outcome.settled,
      changed: outcome.changed,
      gatewayStatus: outcome.gatewayStatus,
      code: outcome.code,
    },
  });
}