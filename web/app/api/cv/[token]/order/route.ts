import { NextResponse, type NextRequest } from "next/server";
import { getCvDocumentByToken } from "@/lib/cv/repository";
import { createCvExportPayment } from "@/lib/payment/service";
import { verifyTurnstile } from "@/lib/turnstile";
import { headers } from "next/headers";

/**
 * POST /api/cv/[token]/order — buy the PDF for one CV (docs/BALI_KERJA_CV_MAKER_SPEC.md §6).
 *
 * Body: { turnstileToken?, mode? } where `mode` is:
 *   - "pay" (default) — resume the unfinished order, or create one;
 *   - "restart"       — abandon the unfinished order and start a NEW one, which
 *                       is how a buyer changes payment method (Snap pins the
 *                       method once one is chosen).
 *
 * Responses:
 *   { ok: true, paid: true }                     → order settled, no gateway needed
 *   { ok: true, paid: false, redirectUrl: "..." } → Midtrans Snap (resumed or new)
 *
 * Free / 100%-discount orders are settled server-side without ever calling the
 * payment gateway; the amount always comes from the DB product row, never from
 * the client.
 *
 * Turnstile is enforced here (the money path) — unlike draft creation, which is
 * deliberately open so a widget failure can never block the first interaction.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const doc = await getCvDocumentByToken(token);
  if (!doc) return NextResponse.json({ error: "CV_NOT_FOUND" }, { status: 404 });

  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

  let body: { turnstileToken?: unknown; mode?: unknown } = {};
  try {
    body = (await request.json()) as { turnstileToken?: unknown; mode?: unknown };
  } catch {
    // body is optional
  }
  const turnstileOk = await verifyTurnstile(
    typeof body.turnstileToken === "string" ? body.turnstileToken : undefined,
    ip,
  );
  if (!turnstileOk) {
    return NextResponse.json({ error: "TURNSTILE_FAILED" }, { status: 403 });
  }

  // Derive the live origin so Midtrans returns the buyer to the domain they are on.
  const forwardedHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
  const baseUrl = forwardedHost ? `${forwardedProto}://${forwardedHost}` : undefined;

  try {
    const result = await createCvExportPayment(String(doc.id), baseUrl, {
      restart: body.mode === "restart",
    });
    return NextResponse.json({
      ok: true,
      paid: result.paid,
      redirectUrl: result.redirectUrl,
      configured: result.configured,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "ORDER_FAILED";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}