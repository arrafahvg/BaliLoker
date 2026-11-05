import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getPendingPayment } from "@/lib/payment/service";
import { pickPrimaryPayment } from "@/lib/payment/reconcile";
import { parseJobBody, resolveTaxonomies } from "@/lib/job-validation";
import { allTitles } from "@/lib/job-titles";

/**
 * GET /api/manage/[token] — private management URL status (spec §14, §62).
 * Returns the full job + payment state for the token holder only.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const { data: job, error } = await supabaseAdmin
    .from("jobs")
    .select(`
      id, slug, title, status, rejection_reason, management_token,
      publication_start, publication_end, created_at,
      company_name,
      extra_titles,
      description, responsibilities, requirements, benefits, skills, languages,
      salary_min, salary_max, salary_visible, experience, education, positions,
      work_mode, deadline, area,
      apply_whatsapp, apply_email, apply_url,
      category_id, type_id, location_id,
      job_submissions!job_submissions_job_id_fkey(id, contact_name, contact_email, contact_phone, payments(status, external_id, amount_idr, created_at))
    `)
    .eq("management_token", token)
    .maybeSingle();

  if (error || !job) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }

  const submission = job.job_submissions?.[0] ?? null;
  // Prefer the settled row, else the newest — so after changing payment method a
  // PAID row is shown instead of the old CANCELLED one (stale status).
  const payments = submission?.payments;
  const payment = pickPrimaryPayment(
    payments as { status: string; amount_idr?: number; external_id?: string; created_at?: string | null }[] | undefined,
  );

  // An unfinished order always has a reopenable payment link: a closed Snap tab
  // must never leave the employer without a way to pay (§6, §13).
  const pending = submission?.id
    ? await getPendingPayment({ submissionId: String(submission.id) })
    : null;

  return NextResponse.json({
    ok: true,
    job: {
      id: job.id, slug: job.slug, title: job.title, status: job.status,
      /** Primary title first; every advertised role is searchable/visible. */
      titles: allTitles(job.title, job.extra_titles),
      company: job.company_name ?? "",
      rejectionReason: job.rejection_reason,
      publicationStart: job.publication_start, publicationEnd: job.publication_end,
      createdAt: job.created_at,
      description: job.description ?? "", responsibilities: job.responsibilities ?? [],
      requirements: job.requirements ?? [], benefits: job.benefits ?? [],
      skills: job.skills ?? [], languages: job.languages ?? [],
      salaryMin: job.salary_min ?? "", salaryMax: job.salary_max ?? "",
      salaryVisible: job.salary_visible, experience: job.experience ?? "",
      education: job.education ?? "", positions: job.positions,
      workMode: job.work_mode, deadline: job.deadline ?? "",
      area: job.area ?? "",
      applyWhatsapp: job.apply_whatsapp ?? "", applyEmail: job.apply_email ?? "",
      applyUrl: job.apply_url ?? "",
      categoryId: job.category_id, typeId: job.type_id, locationId: job.location_id,
      contactName: submission?.contact_name ?? "", contactEmail: submission?.contact_email ?? "",
      contactPhone: submission?.contact_phone ?? "",
    },
    payment: payment
      ? {
          status: payment.status,
          amountIdr: payment.amount_idr,
          externalId: payment.external_id,
          /** Hosted page for the unfinished order (null once settled). */
          resumeUrl: pending?.resumeUrl ?? null,
        }
      : null,
    submissionId: submission?.id ?? null,
  });
}

/**
 * PUT /api/manage/[token] — employer edits a CHANGES_REQUESTED job and resubmits it
 * for moderation (spec §14, §29). Token-gated: the management token IS the credential.
 *
 * Only jobs in CHANGES_REQUESTED are editable. On success the job returns to
 * PENDING_REVIEW with rejection_reason cleared, so the moderation queue re-picks it.
 */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  const { data: job, error: jobErr } = await supabaseAdmin
    .from("jobs").select("id, status, submission_id").eq("management_token", token).maybeSingle();
  if (jobErr) return NextResponse.json({ error: "JOB_LOAD_FAILED" }, { status: 500 });
  if (!job) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (job.status !== "CHANGES_REQUESTED" && job.status !== "PENDING_PAYMENT") {
    return NextResponse.json({ error: "NOT_EDITABLE", status: job.status }, { status: 409 });
  }

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 }); }

  const parsed = parseJobBody(body);
  if (parsed.errors) return NextResponse.json({ error: "VALIDATION", issues: parsed.errors }, { status: 400 });

  const tax = await resolveTaxonomies(parsed.data!);
  if (tax.error) return NextResponse.json({ error: "VALIDATION", issues: [tax.error] }, { status: 400 });

  const { category, jobType, jobTypes, location, locations, branches } = tax.resolved!;
  const d = parsed.data!;
  const { error: updateErr } = await supabaseAdmin
    .from("jobs")
    .update({
      status: job.status === "PENDING_PAYMENT" ? "PENDING_PAYMENT" : "PENDING_REVIEW",
      rejection_reason: null,
      reviewed_by: null,
      reviewed_at: null,
      title: d.title.trim(),
      extra_titles: d.extraTitles,
      description: d.description.trim(),
      responsibilities: d.responsibilities,
      requirements: d.requirements,
      benefits: d.benefits,
      skills: d.skills,
      languages: d.languages,
      salary_min: d.salaryMin,
      salary_max: d.salaryMax,
      salary_visible: d.salaryVisible,
      experience: d.experience,
      education: d.education,
      positions: d.positions,
      work_mode: d.workMode,
      deadline: d.deadline,
      category_id: category.id,
      type_id: jobType.id,
      type_ids: jobTypes.map((jt) => jt.id),
      location_id: location.id,
      location_ids: locations.map((loc) => loc.id),
      location_branches: branches ?? [],
      area: d.area,
      apply_whatsapp: d.applyWhatsapp,
      apply_email: d.applyEmail,
      apply_url: d.applyUrl,
      company_name: d.companyName.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", job.id);

  if (updateErr) return NextResponse.json({ error: "UPDATE_FAILED", detail: updateErr.message }, { status: 500 });

  const nextStatus = job.status === "PENDING_PAYMENT" ? "PENDING_PAYMENT" : "PENDING_REVIEW";

  await supabaseAdmin.from("audit_logs").insert({
    action: "EDIT_JOB", entity: "job", entity_id: job.id,
    previous_value: { status: job.status }, new_value: { status: nextStatus },
  });

  return NextResponse.json({ ok: true, status: nextStatus });
}
