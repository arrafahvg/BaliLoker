import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * GET /api/manage/[token] — private management URL status (spec §14, §62).
 * Returns submission status + payment state for the token holder only.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const { data: job } = await supabaseAdmin
    .from("jobs")
    .select(`
      id, slug, title, status, rejection_reason, management_token,
      publication_start, publication_end, created_at,
      job_submissions!job_submissions_job_id_fkey(id, contact_email, payments(status, external_id, amount_idr))
    `)
    .eq("management_token", token)
    .single();

  if (!job) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const submission = job.job_submissions?.[0] ?? null;
  const payment = submission?.payments?.[0] ?? null;

  return NextResponse.json({
    ok: true,
    job: {
      id: job.id,
      slug: job.slug,
      title: job.title,
      status: job.status,
      rejectionReason: job.rejection_reason,
      publicationStart: job.publication_start,
      publicationEnd: job.publication_end,
      createdAt: job.created_at,
    },
    payment: payment
      ? { status: payment.status, amountIdr: payment.amount_idr, externalId: payment.external_id }
      : null,
    submissionId: submission?.id ?? null,
  });
}
