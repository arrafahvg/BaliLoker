import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { reconcileLatestPayment } from "@/lib/payment/reconcile";

/**
 * POST /api/manage/[token]/payment/status — re-check payment the employer can
 * trigger manually (spec §6, §77).
 *
 * The webhook usually settles the payment within moments, but a lost callback, a
 * stale cached page or a payment that landed just before a reload can leave a
 * PENDING payment and a PENDING_PAYMENT job. This asks the GATEWAY for the truth
 * and, if it settled, settles locally through the same path the webhook uses, so
 * the job moves to PENDING_REVIEW. The client then refreshes the page.
 *
 * Token-gated exactly like the management page itself (the token IS the
 * employer's credential, spec §14).
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const { data: job } = await supabaseAdmin
    .from("jobs")
    .select("id, status")
    .eq("management_token", token)
    .maybeSingle();
  if (!job) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  const { data: submission } = await supabaseAdmin
    .from("job_submissions")
    .select("id")
    .eq("job_id", job.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!submission) return NextResponse.json({ ok: true, payment: null, jobStatus: job.status });

  const outcome = await reconcileLatestPayment({ submissionId: String(submission.id) });

  // Re-read so the client can display the freshest job state.
  const { data: freshJob } = await supabaseAdmin
    .from("jobs")
    .select("id, status")
    .eq("id", job.id)
    .maybeSingle();

  return NextResponse.json({
    ok: true,
    payment: {
      status: outcome.internalStatus,
      settled: outcome.settled,
      changed: outcome.changed,
      gatewayStatus: outcome.gatewayStatus,
      code: outcome.code,
    },
    jobId: job.id,
    jobStatus: freshJob?.status ?? job.status,
  });
}