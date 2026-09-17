import { NextResponse, type NextRequest } from "next/server";
import { createProviderPayment } from "@/lib/payment/service";

/**
 * POST /api/payments/create — start payment for a submission (spec §5–6, §13).
 * Body: { submissionId, managementToken, mode? }
 *
 * `mode`:
 *   - "pay" (default) — resume an unfinished order or create one;
 *   - "restart"       — abandon the unfinished order and start a NEW one, which
 *                       is how an employer changes payment method (Snap pins the
 *                       method once chosen, e.g. a Virtual Account number).
 *
 * Returns the provider redirect URL (Midtrans Snap) when configured.
 */
export async function POST(request: NextRequest) {
  let body: { submissionId?: string; managementToken?: string; mode?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const submissionId = String(body.submissionId ?? "");
  const managementToken = String(body.managementToken ?? "");
  if (!submissionId || !managementToken) {
    return NextResponse.json({ error: "MISSING_FIELDS" }, { status: 400 });
  }
  const restart = body.mode === "restart";

  // Ownership check: the caller must hold the private management token (§14).
  const { supabaseAdmin } = await import("@/lib/supabase/admin");
  const { data: submission } = await supabaseAdmin
    .from("job_submissions")
    .select("id, jobs!job_submissions_job_id_fkey(management_token, status)")
    .eq("id", submissionId)
    .single();

  const jobsRaw = submission?.jobs as { management_token: string } | { management_token: string }[] | undefined;
  const job = Array.isArray(jobsRaw) ? jobsRaw[0] : jobsRaw;
  if (!submission || !job || job.management_token !== managementToken) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  try {
    // Derive the public origin from the incoming request headers so the
    // Midtrans finish callback matches the domain the user is actually on.
    const forwardedHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    const forwardedProto = request.headers.get("x-forwarded-proto") ?? "https";
    const baseUrl = forwardedHost ? `${forwardedProto}://${forwardedHost}` : undefined;

    const result = await createProviderPayment(submissionId, baseUrl, { restart });
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "UNKNOWN";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
