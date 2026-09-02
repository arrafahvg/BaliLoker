import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getProvider } from "@/lib/payment/service";
import { applyWebhook } from "@/lib/payment/webhook";

/**
 * POST /api/payments/midtrans/webhook — provider notification endpoint
 * (spec §6, §44, §77). Signature-verified; stored raw for reconciliation;
 * processed exactly once (idempotent).
 *
 * Configure this URL in the Midtrans dashboard (Settings → Configuration →
 * Payment Notification URL).
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  try {
    const normalized = await getProvider().parseWebhook(rawBody, request.headers);

    // Store the raw webhook first (reconciliation record, §77)…
    const { data: row, error } = await supabaseAdmin
      .from("payment_webhooks")
      .insert({
        provider: "midtrans",
        external_id: normalized.externalId,
        signature_valid: true,
        payload: normalized.raw,
      })
      .select("id")
      .single();
    if (error || !row) {
      return NextResponse.json({ error: "WEBHOOK_RECORD_FAILED" }, { status: 500 });
    }

    // …then process it exactly once.
    const outcome = await applyWebhook(row.id, normalized);
    return NextResponse.json({ ok: true, outcome });
  } catch (err) {
    const message = err instanceof Error ? err.message : "UNKNOWN";
    const invalid = message.includes("SIGNATURE") || message.includes("JSON");

    // Log invalid-signature attempts for the audit trail (§44).
    if (message.includes("SIGNATURE")) {
      try {
        const payload = JSON.parse(rawBody) as Record<string, unknown>;
        await supabaseAdmin.from("payment_webhooks").insert({
          provider: "midtrans",
          external_id: String(payload.order_id ?? "unknown"),
          signature_valid: false,
          payload,
        });
      } catch {
        /* body unparseable — nothing more to record */
      }
    }

    // Midtrans retries on non-2xx; client errors are final for bad requests.
    return NextResponse.json(
      { error: message },
      { status: invalid ? 400 : 500 },
    );
  }
}
