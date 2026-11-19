"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getAdmin } from "@/lib/admin-auth";
import { requireAdmin } from "@/lib/admin-auth";
import { requestRefundForPayment } from "@/lib/payment/webhook";
import { getProvider } from "@/lib/payment/service";
import { flagJob, resolveFlag } from "@/lib/risk";
import { sanitizeRichText, validateRichText } from "@/lib/rich-text";
import { isHexColor } from "@/lib/repositories/announcement-banners";
import { parseJobBody, resolveTaxonomies } from "@/lib/job-validation";
import { getPackageByCode, generateUniqueSlug } from "@/lib/repositories/posting";
import { upsertCompany } from "@/lib/repositories/submission";
import { LEGAL_SLUGS, parseLegalSections, serializeLegalSections } from "@/lib/legal-parse";
import { BUILTIN_TEMPLATES, SAMPLE_VARS } from "@/lib/email/template-defaults";
import { buildEmail } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email/resend";
import { sendJobRejectedEmail, sendJobChangesRequestedEmail } from "@/lib/email/notifications";
import { revalidatePath } from "next/cache";
import { generateEventSlug } from "@/lib/repositories/events";
import type { EventStatus, EventPriceType } from "@/types/database";
import { SOCIAL_LINK_ICONS, type FloatingSocialLink } from "@/lib/floating-social-links";

export type ModerationResult = { error?: string; success?: string };
export type JobManagementResult = { error?: string; success?: string };
export type PaymentManagementResult = { error?: string; success?: string; details?: Record<string, unknown> };
export type RefundManagementResult = { error?: string; success?: string; details?: Record<string, unknown> };
export type EventActionResult = { error?: string; success?: string; id?: string; slug?: string };

function moderationDates(durationDays: number, featuredDays: number) {
  const start = new Date();
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + durationDays);
  const featuredEnd = new Date(start);
  featuredEnd.setUTCDate(featuredEnd.getUTCDate() + featuredDays);
  return {
    publication_start: start.toISOString(),
    publication_end: end.toISOString(),
    featured_start: featuredDays > 0 ? start.toISOString() : null,
    featured_end: featuredDays > 0 ? featuredEnd.toISOString() : null,
  };
}

export async function approveJob(_: ModerationResult, formData: FormData): Promise<ModerationResult> {
  const admin = await requireAdmin("moderation");
  const jobId = String(formData.get("jobId") ?? "");
  if (!jobId) return { error: "Missing job identifier." };

  const { data: job, error: jobError } = await supabaseAdmin
    .from("jobs")
    .select("id, slug, status, package_id, title, job_packages(duration_days, featured_days)")
    .eq("id", jobId)
    .eq("status", "PENDING_REVIEW")
    .maybeSingle();
  if (jobError) return { error: "Unable to load this job for review." };
  if (!job) return { error: "This job is no longer awaiting review." };

  const pkgRaw = job.job_packages as { duration_days: number; featured_days: number } | { duration_days: number; featured_days: number }[] | null;
  const pkg = Array.isArray(pkgRaw) ? pkgRaw[0] : pkgRaw;
  if (!pkg) return { error: "The selected job package is unavailable." };
  const dates = moderationDates(pkg.duration_days, pkg.featured_days);
  const { data: updated, error: updateError } = await supabaseAdmin
    .from("jobs")
    .update({ status: "PUBLISHED", reviewed_by: admin.id, reviewed_at: new Date().toISOString(), rejection_reason: null, ...dates })
    .eq("id", jobId)
    .eq("status", "PENDING_REVIEW")
    .select("id")
    .maybeSingle();
  if (updateError || !updated) return { error: "The job could not be approved. Please refresh and try again." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "APPROVE", entity: "job", entity_id: jobId,
    previous_value: { status: "PENDING_REVIEW" }, new_value: { status: "PUBLISHED", ...dates },
  });
  revalidatePath("/"); revalidatePath("/jobs"); revalidatePath(`/jobs/${job.slug}`); revalidatePath("/sitemap.xml"); revalidatePath("/admin");
  return { success: "Job approved and published." };
}

export async function rejectJob(_: ModerationResult, formData: FormData): Promise<ModerationResult> {
  const admin = await requireAdmin("moderation");
  const jobId = String(formData.get("jobId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!jobId) return { error: "Missing job identifier." };
  if (!reason) return { error: "A rejection reason is required." };

  const { data: job, error: jobError } = await supabaseAdmin
    .from("jobs").select("id, status, submission_id").eq("id", jobId).eq("status", "PENDING_REVIEW").maybeSingle();
  if (jobError) return { error: "Unable to load this job for review." };
  if (!job) return { error: "This job is no longer awaiting review." };

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("jobs")
    .update({ status: "REJECTED", reviewed_by: admin.id, reviewed_at: new Date().toISOString(), rejection_reason: reason })
    .eq("id", jobId).eq("status", "PENDING_REVIEW").select("id").maybeSingle();
  if (updateError || !updated) return { error: "The job could not be rejected. Please refresh and try again." };

  let refundRequested = false;
  if (job.submission_id) {
    const { data: payment } = await supabaseAdmin.from("payments").select("id").eq("submission_id", job.submission_id).eq("status", "PAID").maybeSingle();
    if (payment) refundRequested = (await requestRefundForPayment(payment.id, reason)).requested;
  }

  // Notify the employer their job was rejected and the payment is being
  // refunded (immediately or within 2×24h). Fire-and-safe — never blocks the
  // moderation action, and is deduped per job.
  try {
    await sendJobRejectedEmail(jobId);
  } catch (err) {
    console.error("JOB_REJECTED_EMAIL_TRIGGER_FAILED:", err);
  }

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "REJECT", entity: "job", entity_id: jobId,
    previous_value: { status: "PENDING_REVIEW" }, new_value: { status: "REJECTED", reason, refund_requested: refundRequested },
  });
  revalidatePath("/admin");
  return { success: refundRequested ? "Job rejected and refund requested." : "Job rejected." };
}


export async function requestChanges(_: ModerationResult, formData: FormData): Promise<ModerationResult> {
  const admin = await requireAdmin("moderation");
  const jobId = String(formData.get("jobId") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!jobId) return { error: "Missing job identifier." };
  if (!note) return { error: "A note describing the requested changes is required." };

  const { data: job, error: jobError } = await supabaseAdmin
    .from("jobs").select("id, status, slug").eq("id", jobId).eq("status", "PENDING_REVIEW").maybeSingle();
  if (jobError) return { error: "Unable to load this job for review." };
  if (!job) return { error: "This job is no longer awaiting review." };

  const { data: updated, error: updateError } = await supabaseAdmin
    .from("jobs")
    .update({ status: "CHANGES_REQUESTED", reviewed_by: admin.id, reviewed_at: new Date().toISOString(), rejection_reason: note })
    .eq("id", jobId).eq("status", "PENDING_REVIEW").select("id").maybeSingle();
  if (updateError || !updated) return { error: "The job could not be updated. Please refresh and try again." };

  // Notify the employer that changes were requested, with the management link
  // to edit and resubmit. Fire-and-safe — never blocks the moderation action.
  try {
    await sendJobChangesRequestedEmail(jobId, note);
  } catch (err) {
    console.error("CHANGES_REQUESTED_EMAIL_TRIGGER_FAILED:", err);
  }

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "REQUEST_CHANGES", entity: "job", entity_id: jobId,
    previous_value: { status: "PENDING_REVIEW" }, new_value: { status: "CHANGES_REQUESTED", note },
  });
  revalidatePath("/admin");
  return { success: "Changes requested from the employer." };
}


export async function flagJobAction(_: ModerationResult, formData: FormData): Promise<ModerationResult> {
  const admin = await requireAdmin("moderation");
  const jobId = String(formData.get("jobId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!jobId) return { error: "Missing job identifier." };
  if (!reason) return { error: "A flag reason is required." };
  const { data: job } = await supabaseAdmin
    .from("jobs").select("id, status").eq("id", jobId).maybeSingle();
  if (!job) return { error: "Job not found." };
  await flagJob(jobId, admin.id, reason);
  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "HIDE_JOB", entity: "job", entity_id: jobId,
    new_value: { flag: "MANUAL_FLAG", reason },
  });
  revalidatePath("/admin");
  return { success: "Job flagged for review." };
}

export async function dismissRiskFlagAction(_: ModerationResult, formData: FormData): Promise<ModerationResult> {
  const admin = await requireAdmin("moderation");
  const jobId = String(formData.get("jobId") ?? "");
  const flagIndex = parseInt(String(formData.get("flagIndex") ?? ""), 10);
  if (!jobId) return { error: "Missing job identifier." };
  if (isNaN(flagIndex)) return { error: "Missing flag index." };
  const { data: flags, error } = await supabaseAdmin
    .from("risk_flags")
    .select("id")
    .eq("job_id", jobId)
    .eq("resolved", false)
    .order("created_at", { ascending: false });
  if (error || !flags || !flags[flagIndex]) return { error: "Flag not found." };
  await resolveFlag(flags[flagIndex].id, admin.id);
  revalidatePath("/admin");
  return { success: "Risk flag resolved." };
}

/** Admin logout (§46 audit). */
export async function logout(): Promise<void> {
  const admin = await getAdmin();

  if (admin) {
    await supabaseAdmin.from("audit_logs").insert({
      admin_id: admin.id,
      action: "LOGOUT",
      entity: "admin",
      entity_id: admin.id,
    });
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/* ──────────────────────────────────────────────────────────────
   CMS Pages — spec §32
   ────────────────────────────────────────────────────────────── */

export interface CmsPageData {
  slug: string;
  title_id: string;
  title_en: string;
  body_id: string;
  body_en: string;
  is_published: boolean;
}

export interface CmsPageResult { error?: string; success?: string; page?: CmsPageData; }

export async function createCmsPage(_: CmsPageResult, formData: FormData): Promise<CmsPageResult> {
  const admin = await requireAdmin("cms");
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  const title_id = String(formData.get("title_id") ?? "").trim();
  const title_en = String(formData.get("title_en") ?? "").trim();
  const body_id = String(formData.get("body_id") ?? "");
  const body_en = String(formData.get("body_en") ?? "");
  const is_published = formData.get("is_published") === "on";

  if (!slug || !title_id) {
    return { error: "Slug and Indonesian title are required." };
  }
  if (!/^[a-z0-9-]+$/.test(slug)) {
    return { error: "Slug may only contain lowercase letters, numbers, and hyphens." };
  }
  if ((LEGAL_SLUGS as readonly string[]).includes(slug)) {
    return { error: `"${slug}" is a legal page — edit it on the Legal Pages editor instead.` };
  }

  const { data, error } = await supabaseAdmin
    .from("cms_pages")
    .insert({
      slug,
      title_id,
      title_en,
      body_id,
      body_en,
      is_published,
      updated_by: admin.id,
    })
    .select("slug, title_id, title_en, body_id, body_en, is_published")
    .single();

  if (error) {
    if (error.code === "23505") return { error: "A page with this slug already exists." };
    return { error: "Failed to create page." };
  }

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "CHANGE_CMS",
    entity: "cms_page",
    entity_id: data.slug,
    new_value: data,
  });
  revalidatePath("/admin/cms/pages");
  return { success: "Page created.", page: data };
}

export async function updateCmsPage(_: CmsPageResult, formData: FormData): Promise<CmsPageResult> {
  const admin = await requireAdmin("cms");
  const slug = String(formData.get("slug") ?? "").trim();
  const title_id = String(formData.get("title_id") ?? "").trim();
  const title_en = String(formData.get("title_en") ?? "").trim();
  const body_id = String(formData.get("body_id") ?? "");
  const body_en = String(formData.get("body_en") ?? "");
  const is_published = formData.get("is_published") === "on";

  if (!slug || !title_id) {
    return { error: "Slug and Indonesian title are required." };
  }

  const { data, error } = await supabaseAdmin
    .from("cms_pages")
    .update({
      title_id,
      title_en,
      body_id,
      body_en,
      is_published,
      updated_by: admin.id,
    })
    .eq("slug", slug)
    .select("slug, title_id, title_en, body_id, body_en, is_published")
    .single();

  if (error) return { error: "Failed to update page." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "CHANGE_CMS",
    entity: "cms_page",
    entity_id: slug,
    new_value: data,
  });
  revalidatePath("/admin/cms/pages");
  revalidatePath(`/${slug}`);
  return { success: "Page updated.", page: data };
}

export async function deleteCmsPage(_: CmsPageResult, formData: FormData): Promise<CmsPageResult> {
  const admin = await requireAdmin("cms");
  const slug = String(formData.get("slug") ?? "").trim();
  if ((LEGAL_SLUGS as readonly string[]).includes(slug)) {
    return { error: `"${slug}" is a legal page and cannot be deleted here.` };
  }

  const { error } = await supabaseAdmin.from("cms_pages").delete().eq("slug", slug);
  if (error) return { error: "Failed to delete page." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "CHANGE_CMS",
    entity: "cms_page",
    entity_id: slug,
    previous_value: { slug },
  });
  revalidatePath("/admin/cms/pages");
  return { success: "Page deleted." };
}

export async function toggleCmsPagePublish(_: CmsPageResult, formData: FormData): Promise<CmsPageResult> {
  const admin = await requireAdmin("cms");
  const slug = String(formData.get("slug") ?? "").trim();
  const is_published = formData.get("is_published") === "on";

  const { error } = await supabaseAdmin
    .from("cms_pages")
    .update({ is_published, updated_by: admin.id })
    .eq("slug", slug)
    .select("slug, is_published")
    .single();

  if (error) return { error: "Failed to update page status." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "CHANGE_CMS",
    entity: "cms_page",
    entity_id: slug,
    new_value: { is_published },
  });
  revalidatePath("/admin/cms/pages");
  revalidatePath(`/${slug}`);
  return { success: is_published ? "Page published." : "Page unpublished." };
}

/* ──────────────────────────────────────────────────────────────
   Legal Pages editor — Terms / Privacy / FAQ (spec §61)
   Content is stored as validated JSON section arrays in
   cms_pages.body_id / body_en. Public pages fall back to the
   built-in defaults whenever a row is missing or unpublished.
   ────────────────────────────────────────────────────────────── */

export async function saveLegalContentAction(_: CmsPageResult, formData: FormData): Promise<CmsPageResult> {
  const admin = await requireAdmin("cms");
  const slug = String(formData.get("slug") ?? "").trim();

  if (!(LEGAL_SLUGS as readonly string[]).includes(slug)) {
    return { error: "Unknown legal page." };
  }

  const title_id = String(formData.get("title_id") ?? "").trim();
  const title_en = String(formData.get("title_en") ?? "").trim();
  const body_id_json = String(formData.get("body_id") ?? "");
  const body_en_json = String(formData.get("body_en") ?? "");
  const is_published = formData.get("is_published") === "on";

  if (!title_id) {
    return { error: "Indonesian title is required." };
  }

  const sectionsId = parseLegalSections(body_id_json);
  const sectionsEn = parseLegalSections(body_en_json);
  if (!sectionsId || !sectionsEn) {
    return { error: "Each language needs at least one section with a title and one paragraph." };
  }

  const body_id = serializeLegalSections(sectionsId);
  const body_en = serializeLegalSections(sectionsEn);

  const { data: previous } = await supabaseAdmin
    .from("cms_pages")
    .select("title_id, title_en, body_id, body_en, is_published")
    .eq("slug", slug)
    .maybeSingle();

  const { data, error } = await supabaseAdmin
    .from("cms_pages")
    .upsert(
      {
        slug,
        title_id,
        title_en,
        body_id,
        body_en,
        is_published,
        updated_by: admin.id,
      },
      { onConflict: "slug" }
    )
    .select("slug, title_id, title_en, body_id, body_en, is_published")
    .single();

  if (error) return { error: "Failed to save legal content." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "CHANGE_CMS",
    entity: "cms_page",
    entity_id: slug,
    previous_value: previous ?? null,
    new_value: { title_id, title_en, body_id, body_en, is_published },
  });
  revalidatePath("/admin/cms/legal");
  revalidatePath("/admin/cms/pages");
  revalidatePath(`/${slug}`);
  return { success: "Legal content saved.", page: data };
}

/* ──────────────────────────────────────────────────────────────
   Email templates editor — spec §37/§63 (CMS-editable templates)
   Built-in defaults in lib/email/template-defaults.ts; DB rows in
   email_templates override per column. A missing row never breaks
   a send.
   ────────────────────────────────────────────────────────────── */

export type EmailTemplateResult = { error?: string; success?: string };

const EMAIL_TEMPLATE_KEY_RE = /^[a-z0-9_]+$/;

export async function saveEmailTemplateAction(_: EmailTemplateResult, formData: FormData): Promise<EmailTemplateResult> {
  const admin = await requireAdmin("cms");
  const key = String(formData.get("key") ?? "").trim();
  if (!key || !EMAIL_TEMPLATE_KEY_RE.test(key)) return { error: "A valid template key is required." };
  if (!BUILTIN_TEMPLATES[key]) return { error: "Unknown template key." };

  const subject_id = String(formData.get("subject_id") ?? "").trim();
  const subject_en = String(formData.get("subject_en") ?? "").trim();
  const body_id = String(formData.get("body_id") ?? "");
  const body_en = String(formData.get("body_en") ?? "");
  if (!subject_id || !body_id) return { error: "Indonesian subject and body are required." };

  const { data: previous } = await supabaseAdmin
    .from("email_templates")
    .select("subject_id, subject_en, body_id, body_en")
    .eq("key", key)
    .maybeSingle();

  const { error } = await supabaseAdmin
    .from("email_templates")
    .upsert(
      {
        key,
        subject_id,
        subject_en: subject_en || subject_id,
        body_id,
        body_en: body_en || body_id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );
  if (error) return { error: "Failed to save template." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "CHANGE_EMAIL_TEMPLATE",
    entity: "email_template",
    entity_id: key,
    previous_value: previous ?? null,
    new_value: { subject_id, subject_en: subject_en || subject_id, body_id, body_en: body_en || body_id },
  });
  revalidatePath("/admin/cms/email-templates");
  return { success: "Template saved." };
}

export async function resetEmailTemplateAction(_: EmailTemplateResult, formData: FormData): Promise<EmailTemplateResult> {
  const admin = await requireAdmin("cms");
  const key = String(formData.get("key") ?? "").trim();
  if (!key || !BUILTIN_TEMPLATES[key]) return { error: "Unknown template key." };

  const { data: previous } = await supabaseAdmin
    .from("email_templates")
    .select("subject_id, subject_en, body_id, body_en")
    .eq("key", key)
    .maybeSingle();
  if (!previous) return { error: "This template already uses the built-in default." };

  const { error } = await supabaseAdmin.from("email_templates").delete().eq("key", key);
  if (error) return { error: "Failed to reset template." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "RESET_EMAIL_TEMPLATE",
    entity: "email_template",
    entity_id: key,
    previous_value: previous,
  });
  revalidatePath("/admin/cms/email-templates");
  return { success: "Template reset to the built-in default." };
}

export async function sendEmailTemplateTestAction(_: EmailTemplateResult, formData: FormData): Promise<EmailTemplateResult> {
  const admin = await requireAdmin("cms");
  const key = String(formData.get("key") ?? "").trim();
  if (!key || !BUILTIN_TEMPLATES[key]) return { error: "Unknown template key." };

  // Test emails go to the logged-in admin's own address — under the free
  // resend.dev test sender this is the only deliverable recipient.
  const { data: adminRow } = await supabaseAdmin
    .from("admins")
    .select("email")
    .eq("id", admin.id)
    .maybeSingle();
  if (!adminRow?.email) return { error: "Admin email not found." };

  const rendered = await buildEmail(key, "id", SAMPLE_VARS);
  const result = await sendEmail({
    to: adminRow.email,
    subject: `[BaliKerja TEST] ${rendered.subject}`,
    html: rendered.html,
    text: rendered.text,
  });

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "SEND_TEST_EMAIL",
    entity: "email_template",
    entity_id: key,
    new_value: { to: adminRow.email, sent: result.sent, error: result.sent ? null : result.error },
  });
  revalidatePath("/admin/notifications");

  if (!result.sent) return { error: `Test send failed: ${result.error}` };
  return { success: `Test email sent to ${adminRow.email}.` };
}


export async function removeJob(_: JobManagementResult, formData: FormData): Promise<JobManagementResult> {
  const admin = await requireAdmin("jobs");
  const jobId = String(formData.get("jobId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  if (!jobId) return { error: "Missing job identifier." };

  const { data: job, error: jobError } = await supabaseAdmin
    .from("jobs")
    .select("id, status, slug")
    .eq("id", jobId)
    .maybeSingle();
  if (jobError) return { error: "Unable to load this job." };
  if (!job) return { error: "Job not found." };

  const { error: updateError } = await supabaseAdmin
    .from("jobs")
    .update({ status: "REMOVED", updated_at: new Date().toISOString() })
    .eq("id", jobId);
  if (updateError) return { error: "Failed to remove job." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "REMOVE",
    entity: "job",
    entity_id: jobId,
    previous_value: { status: job.status },
    new_value: { status: "REMOVED", reason },
  });
  revalidatePath("/");
  revalidatePath("/jobs");
  if (job.slug) revalidatePath(`/jobs/${job.slug}`);
  revalidatePath("/admin/jobs");
  return { success: "Job removed." };
}

/**
 * Job statuses that extendJobExpiration may act on.
 *
 * PUBLISHED - ordinary extension: the window grows from its current end.
 * EXPIRED  - revival: the listing is past publication_end, so extending it in
 *            place would still yield a past date and the public RLS policy
 *            would keep it hidden. The action therefore restarts the window at
 *            now + days and flips the status back to PUBLISHED.
 * REMOVED is deliberately excluded: an archived job is a historical record and
 * reviving it would resurrect a listing the owner already retired.
 */
const REVIVABLE_STATUSES = ["PUBLISHED", "EXPIRED"];

export async function extendJobExpiration(_: JobManagementResult, formData: FormData): Promise<JobManagementResult> {
  const admin = await requireAdmin("jobs");
  const jobId = String(formData.get("jobId") ?? "").trim();
  const days = parseInt(String(formData.get("days") ?? "30"), 10);
  if (!jobId) return { error: "Missing job identifier." };
  if (isNaN(days) || days <= 0) return { error: "Invalid number of days." };

  const { data: job, error: jobError } = await supabaseAdmin
    .from("jobs")
    .select("id, status, slug, publication_start, publication_end, featured_end")
    .eq("id", jobId)
    .in("status", REVIVABLE_STATUSES)
    .maybeSingle();
  if (jobError) return { error: "Unable to load this job." };
  if (!job) {
    return {
      error:
        "Only published or expired jobs can be extended. A removed job cannot be brought back - create it again instead.",
    };
  }

  const currentEnd = job.publication_end ? new Date(job.publication_end) : new Date();
  let newEnd = new Date(currentEnd);
  newEnd.setUTCDate(newEnd.getUTCDate() + days);

  // Featured window. When the window is still open we extend it from where it
  // already ends. When it has ALREADY lapsed we re-anchor it to now + days, so
  // extending a job restores its featured/premium prominence instead of
  // silently doing nothing: the public tier is derived from featured_end > now
  // (public-jobs.ts), so a stale date leaves the job a plain, unpinned card
  // forever no matter how often an admin extends it.
  let newFeaturedEnd = job.featured_end;
  if (job.featured_end) {
    const now = new Date();
    const currentFeaturedEnd = new Date(job.featured_end);
    const featuredBase = currentFeaturedEnd > now ? currentFeaturedEnd : now;
    const extendedFeatured = new Date(featuredBase);
    extendedFeatured.setUTCDate(extendedFeatured.getUTCDate() + days);
    newFeaturedEnd = extendedFeatured.toISOString();
  }

  // An EXPIRED job is REVIVED rather than merely extended: its publication_end is
  // already in the past, so extending from it would still yield a past date and
  // the public RLS policy (status = PUBLISHED and publication_end > now()) would
  // keep it hidden. So for a non-PUBLISHED job the window restarts at now + days
  // and the status flips back to PUBLISHED. A PUBLISHED job keeps the existing
  // extend-from-current-end behaviour.
  //
  // A revival also re-bases publication_start to now. That is deliberate: the public
  // listing orders by publication_start DESC, so without it a revived job would
  // reappear buried at the bottom of /jobs and its "posted N days ago" label
  // would still read 90+. created_at is untouched, so the original submission
  // record is preserved, and the previous publication_start is written to the
  // audit log below.
  const reviving = job.status !== "PUBLISHED";
  const base = reviving ? new Date() : currentEnd;
  const revivedEnd = new Date(base);
  revivedEnd.setUTCDate(revivedEnd.getUTCDate() + days);
  newEnd = revivedEnd;

  const { error: updateError } = await supabaseAdmin
    .from("jobs")
    .update({
      status: "PUBLISHED",
      publication_start: reviving ? new Date().toISOString() : undefined,
      publication_end: newEnd.toISOString(),
      featured_end: newFeaturedEnd,
      updated_at: new Date().toISOString(),
    })
    .eq("id", jobId);
  if (updateError) return { error: "Failed to extend job expiration." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "EXTEND",
    entity: "job",
    entity_id: jobId,
    previous_value: {
      status: job.status,
      publication_start: job.publication_start,
      publication_end: job.publication_end,
      featured_end: job.featured_end,
    },
    new_value: {
      status: "PUBLISHED",
      publication_end: newEnd.toISOString(),
      featured_end: newFeaturedEnd,
    },
  });
  revalidatePath("/");
  revalidatePath("/jobs");
  if (job.slug) revalidatePath(`/jobs/${job.slug}`);
  revalidatePath("/admin/jobs");
  return {
    success: reviving
      ? `Job revived and republished for ${days} days.`
      : `Job extended by ${days} days.`,
  };
}

/* ──────────────────────────────────────────────────────────────
   Draft review & publish — XLSX-imported jobs land as DRAFT and stay
   hidden until an admin reviews and publishes them (spec §30).
   ────────────────────────────────────────────────────────────── */

/** Revalidate every cache a job going live (or changing) touches. */
function revalidateJobPaths(slug?: string | null) {
  revalidatePath("/");
  revalidatePath("/jobs");
  if (slug) revalidatePath(`/jobs/${slug}`);
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/jobs");
}

/**
 * Publish ONE draft job from the admin job list. Admin-only
 * (requireAdmin("jobs")); only DRAFT rows are eligible, and the publication +
 * featured windows are computed from the job's package at publish time
 * (imported drafts never had one). Writes an audit_logs PUBLISH entry.
 */
export async function publishDraftJob(_: JobManagementResult, formData: FormData): Promise<JobManagementResult> {
  const admin = await requireAdmin("jobs");
  const jobId = String(formData.get("jobId") ?? "").trim();
  if (!jobId) return { error: "Missing job identifier." };

  const { data: job, error: jobError } = await supabaseAdmin
    .from("jobs")
    .select("id, slug, title, status, package_id, job_packages(duration_days, featured_days)")
    .eq("id", jobId)
    .eq("status", "DRAFT")
    .maybeSingle();
  if (jobError) return { error: "Unable to load this job." };
  if (!job) return { error: "Only draft jobs can be published from here." };

  const pkgRaw = job.job_packages as
    | { duration_days: number; featured_days: number }
    | { duration_days: number; featured_days: number }[]
    | null;
  const pkg = Array.isArray(pkgRaw) ? pkgRaw[0] : pkgRaw;
  if (!pkg) return { error: "This job has no usable package — set a package before publishing." };

  const dates = moderationDates(pkg.duration_days, pkg.featured_days);
  const { data: updated, error: updateError } = await supabaseAdmin
    .from("jobs")
    .update({
      status: "PUBLISHED",
      reviewed_by: admin.id,
      reviewed_at: new Date().toISOString(),
      rejection_reason: null,
      updated_at: new Date().toISOString(),
      ...dates,
    })
    .eq("id", jobId)
    .eq("status", "DRAFT")
    .select("id")
    .maybeSingle();
  if (updateError || !updated) return { error: "The job could not be published. Refresh and try again." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "PUBLISH",
    entity: "job",
    entity_id: jobId,
    previous_value: { status: "DRAFT" },
    new_value: { status: "PUBLISHED", via: "admin_jobs_list", ...dates },
  });

  revalidateJobPaths(job.slug);
  return { success: `"${job.title}" is now live on the public site.` };
}

/**
 * Publish EVERY draft job — the one-click completion of an XLSX import. Each row
 * keeps its own package window; only DRAFT rows are touched, so this can never
 * revive a REMOVED / EXPIRED / REJECTED listing.
 */
export async function publishAllDraftJobs(): Promise<JobManagementResult> {
  const admin = await requireAdmin("jobs");

  const { data: drafts, error } = await supabaseAdmin
    .from("jobs")
    .select("id, slug, title, job_packages(duration_days, featured_days)")
    .eq("status", "DRAFT")
    .order("created_at", { ascending: true });
  if (error) return { error: "Unable to load draft jobs." };
  if (!drafts || drafts.length === 0) return { error: "There are no draft jobs to publish." };

  const now = new Date().toISOString();
  const audits: Record<string, unknown>[] = [];
  let skipped = 0;

  for (const draft of drafts) {
    const pkgRaw = draft.job_packages as
      | { duration_days: number; featured_days: number }
      | { duration_days: number; featured_days: number }[]
      | null;
    const pkg = Array.isArray(pkgRaw) ? pkgRaw[0] : pkgRaw;
    if (!pkg) {
      skipped += 1;
      continue;
    }
    const dates = moderationDates(pkg.duration_days, pkg.featured_days);
    const { error: updateError } = await supabaseAdmin
      .from("jobs")
      .update({
        status: "PUBLISHED",
        reviewed_by: admin.id,
        reviewed_at: now,
        rejection_reason: null,
        updated_at: now,
        ...dates,
      })
      .eq("id", draft.id)
      .eq("status", "DRAFT");
    if (updateError) {
      skipped += 1;
      continue;
    }
    audits.push({
      admin_id: admin.id,
      action: "PUBLISH",
      entity: "job",
      entity_id: draft.id,
      previous_value: { status: "DRAFT" },
      new_value: { status: "PUBLISHED", via: "bulk_publish", ...dates },
    });
  }

  if (audits.length) await supabaseAdmin.from("audit_logs").insert(audits);
  revalidateJobPaths();
  for (const draft of drafts) revalidatePath(`/jobs/${draft.slug}`);

  const published = audits.length;
  if (published === 0) return { error: "None of the drafts could be published — check their packages." };
  return {
    success: `${published} draft job${published === 1 ? "" : "s"} published and live${
      skipped ? ` (${skipped} skipped: no usable package)` : ""
    }.`,
  };
}

/* ──────────────────────────────────────────────────────────────
   Reports Management — spec §24, §25, §35
   ────────────────────────────────────────────────────────────── */

export type ReportManagementResult = { error?: string; success?: string };

export async function dismissReport(
  _: ReportManagementResult,
  formData: FormData
): Promise<ReportManagementResult> {
  const admin = await requireAdmin("reports");
  const reportId = String(formData.get("reportId") ?? "").trim();
  if (!reportId) return { error: "Missing report identifier." };

  const { data: report, error: loadError } = await supabaseAdmin
    .from("job_reports")
    .select("id, status, job_id")
    .eq("id", reportId)
    .maybeSingle();

  if (loadError || !report) return { error: "Report not found." };

  const { error: updateError } = await supabaseAdmin
    .from("job_reports")
    .update({
      status: "DISMISSED",
      resolved_by: admin.id,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", reportId);

  if (updateError) return { error: "Failed to dismiss report." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "RESOLVE_REPORT",
    entity: "job_report",
    entity_id: reportId,
    previous_value: { status: report.status },
    new_value: { status: "DISMISSED" },
  });

  revalidatePath("/admin/reports");
  return { success: "Report dismissed." };
}

export async function markReportReviewing(
  _: ReportManagementResult,
  formData: FormData
): Promise<ReportManagementResult> {
  const admin = await requireAdmin("reports");
  const reportId = String(formData.get("reportId") ?? "").trim();
  if (!reportId) return { error: "Missing report identifier." };

  const { data: report, error: loadError } = await supabaseAdmin
    .from("job_reports")
    .select("id, status")
    .eq("id", reportId)
    .maybeSingle();

  if (loadError || !report) return { error: "Report not found." };

  const { error: updateError } = await supabaseAdmin
    .from("job_reports")
    .update({ status: "REVIEWING" })
    .eq("id", reportId);

  if (updateError) return { error: "Failed to update report status." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "REVIEW_REPORT",
    entity: "job_report",
    entity_id: reportId,
    previous_value: { status: report.status },
    new_value: { status: "REVIEWING" },
  });

  revalidatePath("/admin/reports");
  return { success: "Report marked as in review." };
}

export async function resolveReport(
  _: ReportManagementResult,
  formData: FormData
): Promise<ReportManagementResult> {
  const admin = await requireAdmin("reports");
  const reportId = String(formData.get("reportId") ?? "").trim();
  if (!reportId) return { error: "Missing report identifier." };

  const { data: report, error: loadError } = await supabaseAdmin
    .from("job_reports")
    .select("id, status")
    .eq("id", reportId)
    .maybeSingle();

  if (loadError || !report) return { error: "Report not found." };

  const { error: updateError } = await supabaseAdmin
    .from("job_reports")
    .update({
      status: "RESOLVED",
      resolved_by: admin.id,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", reportId);

  if (updateError) return { error: "Failed to resolve report." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "RESOLVE_REPORT",
    entity: "job_report",
    entity_id: reportId,
    previous_value: { status: report.status },
    new_value: { status: "RESOLVED" },
  });

  revalidatePath("/admin/reports");
  return { success: "Report marked as resolved." };
}

export async function removeJobFromReport(
  _: ReportManagementResult,
  formData: FormData
): Promise<ReportManagementResult> {
  const admin = await requireAdmin("reports");
  const reportId = String(formData.get("reportId") ?? "").trim();
  const jobId = String(formData.get("jobId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim() || "Violation reported by users";

  if (!reportId || !jobId) return { error: "Missing report or job identifier." };

  const { data: job, error: jobError } = await supabaseAdmin
    .from("jobs")
    .select("id, status, slug")
    .eq("id", jobId)
    .maybeSingle();

  if (jobError || !job) return { error: "Associated job not found." };

  // Remove the job
  const { error: updateJobError } = await supabaseAdmin
    .from("jobs")
    .update({ status: "REMOVED", updated_at: new Date().toISOString() })
    .eq("id", jobId);

  if (updateJobError) return { error: "Failed to remove job." };

  // Mark report as resolved
  await supabaseAdmin
    .from("job_reports")
    .update({
      status: "RESOLVED",
      resolved_by: admin.id,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", reportId);

  // Audit logs
  await supabaseAdmin.from("audit_logs").insert([
    {
      admin_id: admin.id,
      action: "REMOVE",
      entity: "job",
      entity_id: jobId,
      previous_value: { status: job.status },
      new_value: { status: "REMOVED", reason: `Removed from report: ${reason}` },
    },
    {
      admin_id: admin.id,
      action: "RESOLVE_REPORT",
      entity: "job_report",
      entity_id: reportId,
      new_value: { status: "RESOLVED", action_taken: "JOB_REMOVED", job_id: jobId },
    },
  ]);

  revalidatePath("/");
  revalidatePath("/jobs");
  if (job.slug) revalidatePath(`/jobs/${job.slug}`);
  revalidatePath("/admin/jobs");
  revalidatePath("/admin/reports");
  return { success: "Job removed and report marked as resolved." };
}

/**
 * Reconcile Payment Action (spec §6, §7, §77, AC #18).
 * Compares internal payment state vs gateway transaction status.
 * If settled on gateway but PENDING internally, synchronizes to PAID and moves job to PENDING_REVIEW.
 */
export async function reconcilePaymentAction(
  _: PaymentManagementResult,
  formData: FormData
): Promise<PaymentManagementResult> {
  const admin = await requireAdmin("payments");
  const paymentId = String(formData.get("paymentId") ?? "").trim();
  if (!paymentId) return { error: "Missing payment identifier." };

  const { data: payment, error: paymentError } = await supabaseAdmin
    .from("payments")
    .select("id, external_id, status, provider, amount_idr, paid_at, job_submissions(id, job_id)")
    .eq("id", paymentId)
    .maybeSingle();

  if (paymentError || !payment) return { error: "Payment record not found." };

  try {
    const provider = getProvider();
    if (!provider.getStatus) {
      return { error: `Provider ${provider.name} does not support live status lookup.` };
    }

    const gateway = await provider.getStatus(payment.external_id);
    const rawSub = payment.job_submissions as { id: string; job_id: string } | { id: string; job_id: string }[] | null;
    const jobId = Array.isArray(rawSub) ? rawSub[0]?.job_id : rawSub?.job_id;

    if (gateway.transactionStatus === "unconfigured") {
      return {
        success: `Provider keys not configured in environment. Internal status remains "${payment.status}".`,
        details: { internalStatus: payment.status, gatewayStatus: "unconfigured" },
      };
    }

    if (gateway.transactionStatus === "not_found") {
      await supabaseAdmin.from("audit_logs").insert({
        admin_id: admin.id,
        action: "RECONCILE_PAYMENT",
        entity: "payment",
        entity_id: paymentId,
        previous_value: { status: payment.status },
        new_value: { status: payment.status, discrepancy: "ORDER_NOT_FOUND_ON_GATEWAY" },
      });
      return {
        error: `Order ${payment.external_id} not found on gateway (queried ${gateway.gatewayEnvironment ?? "sandbox"} environment). The payment may have been created in a different Midtrans environment, or the MIDTRANS_SERVER_KEY / MIDTRANS_ENVIRONMENT in Vercel may not match.`,
        details: { internalStatus: payment.status, gatewayStatus: "not_found", gatewayEnvironment: gateway.gatewayEnvironment },
      };
    }

    // Settled on gateway (settlement or capture)
    const isGatewayPaid = gateway.transactionStatus === "settlement" || gateway.transactionStatus === "capture";

    if (isGatewayPaid && payment.status !== "PAID") {
      const paidAt = gateway.settlementTime || new Date().toISOString();
      await supabaseAdmin
        .from("payments")
        .update({
          status: "PAID",
          paid_at: paidAt,
          payment_type: gateway.paymentType ?? undefined,
          transaction_id: gateway.transactionId ?? undefined,
          raw_payload: (gateway.raw ?? {}) as Record<string, unknown>,
          updated_at: new Date().toISOString(),
        })
        .eq("id", payment.id);

      if (jobId) {
        await supabaseAdmin
          .from("jobs")
          .update({ status: "PENDING_REVIEW", updated_at: new Date().toISOString() })
          .eq("id", jobId)
          .eq("status", "PENDING_PAYMENT");
      }

      await supabaseAdmin.from("audit_logs").insert({
        admin_id: admin.id,
        action: "RECONCILE_PAYMENT",
        entity: "payment",
        entity_id: paymentId,
        previous_value: { status: payment.status },
        new_value: {
          status: "PAID",
          reconciliation: "DISCREPANCY_RESOLVED_TO_PAID",
          gateway_status: gateway.transactionStatus,
          job_id: jobId,
        },
      });

      revalidatePath("/admin/payments");
      revalidatePath("/admin");
      revalidatePath("/admin/jobs");
      return {
        success: `Discrepancy resolved: Gateway confirmed PAID (${gateway.transactionStatus}). Internal status updated and job sent to moderation queue!`,
        details: { internalStatus: "PAID", gatewayStatus: gateway.transactionStatus },
      };
    }

    // Expired or cancelled on gateway
    if ((gateway.transactionStatus === "expire" || gateway.transactionStatus === "cancel") && payment.status === "PENDING") {
      const newStatus = gateway.transactionStatus === "expire" ? "EXPIRED" : "CANCELLED";
      await supabaseAdmin
        .from("payments")
        .update({
          status: newStatus,
          raw_payload: (gateway.raw ?? {}) as Record<string, unknown>,
          updated_at: new Date().toISOString(),
        })
        .eq("id", payment.id);

      await supabaseAdmin.from("audit_logs").insert({
        admin_id: admin.id,
        action: "RECONCILE_PAYMENT",
        entity: "payment",
        entity_id: paymentId,
        previous_value: { status: payment.status },
        new_value: { status: newStatus, gateway_status: gateway.transactionStatus },
      });

      revalidatePath("/admin/payments");
      return {
        success: `Updated to ${newStatus}: Gateway reported transaction ${gateway.transactionStatus}.`,
        details: { internalStatus: newStatus, gatewayStatus: gateway.transactionStatus },
      };
    }

    // Already in sync
    await supabaseAdmin.from("audit_logs").insert({
      admin_id: admin.id,
      action: "RECONCILE_PAYMENT",
      entity: "payment",
      entity_id: paymentId,
      previous_value: { status: payment.status },
      new_value: { status: payment.status, verified_in_sync: true, gateway_status: gateway.transactionStatus },
    });

    revalidatePath("/admin/payments");
    return {
      success: `In Sync: Gateway status is "${gateway.transactionStatus}", matching internal status "${payment.status}".`,
      details: { internalStatus: payment.status, gatewayStatus: gateway.transactionStatus },
    };
  } catch (err) {
    return { error: `Reconciliation error: ${err instanceof Error ? err.message : "Unknown error"}` };
  }
}

/**
 * Reconcile Refund Action (spec §9, §78, AC #19).
 * Checks gateway status for an initiated refund and synchronizes ledger.
 */
export async function reconcileRefundAction(
  _: RefundManagementResult,
  formData: FormData
): Promise<RefundManagementResult> {
  const admin = await requireAdmin("refunds");
  const refundId = String(formData.get("refundId") ?? "").trim();
  if (!refundId) return { error: "Missing refund identifier." };

  const { data: refund, error: refundError } = await supabaseAdmin
    .from("refunds")
    .select("id, external_id, status, amount_idr, payment_id, payments(id, external_id, status, provider)")
    .eq("id", refundId)
    .maybeSingle();

  if (refundError || !refund) return { error: "Refund record not found." };

  // The embedded payments join can come back as an object or a 1-element array
  // depending on PostgREST's relationship inference — normalise before use.
  const rawPaymentJoin = refund.payments as unknown as
    | { id: string; external_id: string; status: string; provider: string }
    | { id: string; external_id: string; status: string; provider: string }[]
    | null;
  const rawPayment = Array.isArray(rawPaymentJoin) ? rawPaymentJoin[0] : rawPaymentJoin;
  if (!rawPayment) return { error: "Associated payment record not found." };

  try {
    const provider = getProvider();
    if (!provider.getStatus) {
      return { error: `Provider ${provider.name} does not support live status lookup.` };
    }

    const gateway = await provider.getStatus(rawPayment.external_id);

    if (gateway.transactionStatus === "unconfigured") {
      return {
        success: `Provider keys not configured in environment. Refund status remains "${refund.status}".`,
        details: { internalStatus: refund.status, gatewayStatus: "unconfigured" },
      };
    }

    // Check if gateway reports money returned to the payer — either a real
    // refund (settled transactions) or a cancellation/void (captured-but-
    // not-settled transactions). Both return the funds, so both complete the
    // refund ledger row.
    const rawObj = (gateway.raw ?? {}) as Record<string, unknown>;
    const refundsList = Array.isArray(rawObj.refunds) ? rawObj.refunds : [];
    const isRefundSettled = gateway.transactionStatus === "refund" || refundsList.length > 0;
    const isCancelled = gateway.transactionStatus === "cancel";

    if (isRefundSettled && refund.status !== "COMPLETED") {
      await supabaseAdmin
        .from("refunds")
        .update({ status: "COMPLETED", updated_at: new Date().toISOString() })
        .eq("id", refund.id);

      await supabaseAdmin
        .from("payments")
        .update({ status: "REFUNDED", updated_at: new Date().toISOString() })
        .eq("id", rawPayment.id);

      await supabaseAdmin.from("audit_logs").insert({
        admin_id: admin.id,
        action: "RECONCILE_REFUND",
        entity: "refund",
        entity_id: refundId,
        previous_value: { status: refund.status },
        new_value: { status: "COMPLETED", payment_id: rawPayment.id },
      });

      revalidatePath("/admin/refunds");
      revalidatePath("/admin/payments");
      return {
        success: `Refund completed: Gateway confirmed refund settlement.`,
        details: { internalStatus: "COMPLETED", gatewayStatus: gateway.transactionStatus },
      };
    }

    // Gateway reports the transaction as cancelled/voided — e.g. the admin
    // (or the auto-fallback) cancelled it while it was captured-but-not-
    // settled. Funds still return to the payer, so complete the refund row.
    if (isCancelled && refund.status !== "COMPLETED") {
      await supabaseAdmin
        .from("refunds")
        .update({
          status: "COMPLETED",
          raw_payload: { decision: "Funds returned to payer via gateway cancellation (void).", cancelled: true },
          updated_at: new Date().toISOString(),
        })
        .eq("id", refund.id);

      await supabaseAdmin
        .from("payments")
        .update({ status: "CANCELLED", updated_at: new Date().toISOString() })
        .eq("id", rawPayment.id);

      await supabaseAdmin.from("audit_logs").insert({
        admin_id: admin.id,
        action: "RECONCILE_REFUND",
        entity: "refund",
        entity_id: refundId,
        previous_value: { status: refund.status },
        new_value: { status: "COMPLETED", gateway_status: "cancel", payment_id: rawPayment.id },
      });

      revalidatePath("/admin/refunds");
      revalidatePath("/admin/payments");
      return {
        success: `Money returned to payer: Gateway reported the transaction as cancelled (void). Refund marked COMPLETED.`,
        details: { internalStatus: "COMPLETED", gatewayStatus: "cancel" },
      };
    }

    // Gateway reports the transaction as unknown — likely an environment/key
    // mismatch (e.g. payment captured in production, keys now sandbox).
    // Surface it as FAILED so the list shows a clear failure indicator,
    // while Retry remains available once the environment is corrected.
    if (gateway.transactionStatus === "not_found") {
      await supabaseAdmin
        .from("refunds")
        .update({
          status: "FAILED",
          raw_payload: { error: `Gateway status not_found for order ${rawPayment.external_id}` },
          updated_at: new Date().toISOString(),
        })
        .eq("id", refund.id);

      await supabaseAdmin.from("audit_logs").insert({
        admin_id: admin.id,
        action: "RECONCILE_REFUND",
        entity: "refund",
        entity_id: refundId,
        previous_value: { status: refund.status },
        new_value: { status: "FAILED", gateway_status: "not_found" },
      });

      revalidatePath("/admin/refunds");
      return {
        success: `Checked gateway: Order ${rawPayment.external_id} was not found on the Midtrans environment. Refund marked as FAILED — verify MIDTRANS_SERVER_KEY / MIDTRANS_ENVIRONMENT, then Retry.`,
        details: { internalStatus: "FAILED", gatewayStatus: "not_found" },
      };
    }

    await supabaseAdmin.from("audit_logs").insert({
      admin_id: admin.id,
      action: "RECONCILE_REFUND",
      entity: "refund",
      entity_id: refundId,
      previous_value: { status: refund.status },
      new_value: { status: refund.status, gateway_status: gateway.transactionStatus },
    });

    revalidatePath("/admin/refunds");
    return {
      success: `Checked gateway: Gateway status is "${gateway.transactionStatus}". Refund remains "${refund.status}".`,
      details: { internalStatus: refund.status, gatewayStatus: gateway.transactionStatus },
    };
  } catch (err) {
    return { error: `Reconciliation error: ${err instanceof Error ? err.message : "Unknown error"}` };
  }
}

/**
 * Mark Refund Manually Completed Action (spec §9, §78).
 * For payment methods (like QRIS or Bank Transfer) where the gateway cannot auto-refund,
 * finance/admin performs manual bank transfer and marks the refund record completed with reference proof.
 */
export async function markRefundManualAction(
  _: RefundManagementResult,
  formData: FormData
): Promise<RefundManagementResult> {
  const admin = await requireAdmin("refunds");
  const refundId = String(formData.get("refundId") ?? "").trim();
  const referenceNote = String(formData.get("referenceNote") ?? "").trim();

  if (!refundId) return { error: "Missing refund identifier." };
  if (!referenceNote) return { error: "Please enter transfer/reference notes (e.g. Bank BCA #123456, recipient name)." };

  const { data: refund, error: refundError } = await supabaseAdmin
    .from("refunds")
    .select("id, payment_id, status, amount_idr, external_id, raw_payload")
    .eq("id", refundId)
    .maybeSingle();

  if (refundError || !refund) return { error: "Refund record not found." };
  if (refund.status === "COMPLETED") return { error: "This refund is already marked as completed." };

  const prevPayload = (refund.raw_payload as Record<string, unknown>) ?? {};
  const newPayload = {
    ...prevPayload,
    manual_resolution: {
      reference_note: referenceNote,
      resolved_by: admin.email,
      resolved_by_id: admin.id,
      resolved_at: new Date().toISOString(),
    },
  };

  const { error: updateRefundError } = await supabaseAdmin
    .from("refunds")
    .update({
      status: "COMPLETED",
      raw_payload: newPayload,
      updated_at: new Date().toISOString(),
    })
    .eq("id", refund.id);

  if (updateRefundError) return { error: "Failed to update refund status." };

  await supabaseAdmin
    .from("payments")
    .update({ status: "REFUNDED", updated_at: new Date().toISOString() })
    .eq("id", refund.payment_id);

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "MANUAL_REFUND_COMPLETED",
    entity: "refund",
    entity_id: refundId,
    previous_value: { status: refund.status },
    new_value: { status: "COMPLETED", manual_reference: referenceNote, payment_id: refund.payment_id },
  });

  revalidatePath("/admin/refunds");
  revalidatePath("/admin/payments");
  revalidatePath("/admin");
  return { success: `Refund marked as manually completed. Reference: "${referenceNote}".` };
}

/**
 * Retry Refund Action (spec §9).
 * Retries dispatching refund request to payment provider if failed or requested.
 */
export async function retryRefundAction(
  _: RefundManagementResult,
  formData: FormData
): Promise<RefundManagementResult> {
  const admin = await requireAdmin("refunds");
  const refundId = String(formData.get("refundId") ?? "").trim();
  if (!refundId) return { error: "Missing refund identifier." };

  const { data: refund, error: refundError } = await supabaseAdmin
    .from("refunds")
    .select("id, external_id, amount_idr, reason, status, payments(id, external_id, transaction_id, status, provider)")
    .eq("id", refundId)
    .maybeSingle();

  if (refundError || !refund) return { error: "Refund record not found." };
  if (refund.status === "COMPLETED") return { error: "Refund is already completed." };

  // Normalise the embedded payments join (object or 1-element array).
  const rawPaymentJoin = refund.payments as unknown as
    | { id: string; external_id: string; transaction_id: string | null; status: string; provider: string }
    | { id: string; external_id: string; transaction_id: string | null; status: string; provider: string }[]
    | null;
  const rawPayment = Array.isArray(rawPaymentJoin) ? rawPaymentJoin[0] : rawPaymentJoin;
  if (!rawPayment) return { error: "Associated payment record not found." };

  const provider = getProvider();
  if (!provider.refundPayment) {
    return { error: `Provider ${provider.name} does not support automated refunds.` };
  }

  try {
    const result = await provider.refundPayment!({
      externalId: rawPayment.external_id,
      transactionId: rawPayment.transaction_id,
      refundId: refund.external_id,
      amountIdr: refund.amount_idr,
      reason: refund.reason,
      requireSettlementCheck: true,
    });

    const isNotFound = result.message?.includes("not found on the Midtrans") ?? false;
    const isChallenge = result.message?.includes("challenge") ?? false;
    let newStatus = result.accepted ? "PROCESSING" : isNotFound ? "FAILED" : "REQUESTED";
    let decision = result.message ?? "";

    // Refund refused (e.g. captured-but-not-settled → gateway 412): fall back
    // to a gateway cancellation (void) — funds still return to the payer.
    if (!result.accepted && !isNotFound && !isChallenge && provider.cancelPayment) {
      const cancel = await provider.cancelPayment(rawPayment.external_id);
      if (cancel.ok) {
        newStatus = "COMPLETED";
        decision = `Funds returned to payer via gateway cancellation (void). ${cancel.message ?? ""}`.trim();
        await supabaseAdmin
          .from("payments")
          .update({ status: "CANCELLED", updated_at: new Date().toISOString() })
          .eq("id", rawPayment.id);
      } else {
        decision = `${decision} Cancel fallback also failed: ${cancel.message ?? "unknown gateway error"}`;
      }
    }

    await supabaseAdmin
      .from("refunds")
      .update({
        status: newStatus,
        ...(decision ? { raw_payload: { decision, settled: result.settled } } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", refund.id);

    await supabaseAdmin.from("audit_logs").insert({
      admin_id: admin.id,
      action: "RETRY_REFUND",
      entity: "refund",
      entity_id: refundId,
      previous_value: { status: refund.status },
      new_value: { status: newStatus, accepted_by_gateway: result.accepted, message: result.message },
    });

    revalidatePath("/admin/refunds");
    return {
      success:
        newStatus === "COMPLETED"
          ? `Money returned to payer via gateway cancellation (void). ${decision}`
          : result.accepted
            ? "Refund dispatched to gateway (status: PROCESSING)."
            : `Refund not dispatched. ${decision || "Awaiting gateway processing."}`,
    };
  } catch (err) {
    return { error: `Gateway error: ${err instanceof Error ? err.message : "Provider refused refund request."}` };
  }
}

/**
 * Lightweight poll target for the admin sidebar alert (spec §79):
 * number of jobs currently in PENDING_REVIEW. Returns 0 for callers
 * without the moderation capability (or logged out) - count is not sensitive.
 */
export async function getPendingReviewCountAction(): Promise<number> {
  try {
    await requireAdmin("moderation");
  } catch {
    return 0;
  }
  const { count, error } = await supabaseAdmin
    .from("jobs")
    .select("id", { count: "exact", head: true })
    .eq("status", "PENDING_REVIEW");
  if (error) return 0;
  return count ?? 0;
}

/**
 * Bulk actions (§78): reconcile every selected row in one click.
 * They reuse the single-row actions so audit + status logic stays identical.
 */
export interface BulkActionResult {
  total: number;
  succeeded: number;
  failed: number;
  details: string[];
}

export async function bulkReconcilePaymentsAction(paymentIds: string[]): Promise<BulkActionResult> {
  await requireAdmin("payments");
  const ids = (paymentIds ?? []).filter(Boolean).slice(0, 50);
  const result: BulkActionResult = { total: ids.length, succeeded: 0, failed: 0, details: [] };
  for (const id of ids) {
    const fd = new FormData();
    fd.append("paymentId", id);
    const res = await reconcilePaymentAction({}, fd);
    if (res.error) {
      result.failed += 1;
      result.details.push(`Payment ${id.slice(0, 8)}: ${res.error}`);
    } else {
      result.succeeded += 1;
    }
  }
  revalidatePath("/admin/payments");
  return result;
}

export async function bulkReconcileRefundsAction(refundIds: string[]): Promise<BulkActionResult> {
  await requireAdmin("refunds");
  const ids = (refundIds ?? []).filter(Boolean).slice(0, 50);
  const result: BulkActionResult = { total: ids.length, succeeded: 0, failed: 0, details: [] };
  for (const id of ids) {
    const fd = new FormData();
    fd.append("refundId", id);
    const res = await reconcileRefundAction({}, fd);
    if (res.error) {
      result.failed += 1;
      result.details.push(`Refund ${id.slice(0, 8)}: ${res.error}`);
    } else {
      result.succeeded += 1;
    }
  }
  revalidatePath("/admin/refunds");
  return result;
}

/* ──────────────────────────────────────────────────────────────
   CMS Banners — spec §33
   ────────────────────────────────────────────────────────────── */

export type BannerResult = { error?: string; success?: string };

const BANNER_PLACEMENTS = ["home_top", "home_middle", "home_bottom", "jobs_sidebar"];
const BANNER_STATUSES = ["DRAFT", "ACTIVE", "PAUSED", "EXPIRED"];

function parseDateInput(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  const d = new Date(t);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export async function createBannerAction(_: BannerResult, formData: FormData): Promise<BannerResult> {
  const admin = await requireAdmin("cms");
  const title = String(formData.get("title") ?? "").trim();
  const imageUrl = String(formData.get("imageUrl") ?? "").trim();
  const linkUrl = String(formData.get("linkUrl") ?? "").trim();
  const placement = String(formData.get("placement") ?? "home_top").trim();
  const status = String(formData.get("status") ?? "DRAFT").trim().toUpperCase();
  const startsAt = parseDateInput(String(formData.get("startsAt") ?? ""));
  const endsAt = parseDateInput(String(formData.get("endsAt") ?? ""));

  if (!title) return { error: "Title is required." };
  if (!imageUrl) return { error: "Image URL is required." };
  if (!BANNER_PLACEMENTS.includes(placement)) return { error: "Invalid banner placement." };
  if (!BANNER_STATUSES.includes(status)) return { error: "Invalid banner status." };
  if (startsAt && endsAt && endsAt < startsAt) return { error: "End date must be after the start date." };

  const { data: banner, error } = await supabaseAdmin
    .from("banners")
    .insert({
      title,
      image_url: imageUrl,
      link_url: linkUrl || null,
      placement,
      status,
      starts_at: startsAt,
      ends_at: endsAt,
    })
    .select("id")
    .single();
  if (error) return { error: `Failed to create banner: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "BANNER_CREATE",
    entity: "banner",
    entity_id: banner.id,
    new_value: { title, placement, status },
  });
  revalidatePath("/");
  revalidatePath("/admin/cms/banners");
  return { success: `Banner "${title}" created.` };
}

export async function updateBannerAction(_: BannerResult, formData: FormData): Promise<BannerResult> {
  const admin = await requireAdmin("cms");
  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const imageUrl = String(formData.get("imageUrl") ?? "").trim();
  const linkUrl = String(formData.get("linkUrl") ?? "").trim();
  const placement = String(formData.get("placement") ?? "home_top").trim();
  const status = String(formData.get("status") ?? "DRAFT").trim().toUpperCase();
  const startsAt = parseDateInput(String(formData.get("startsAt") ?? ""));
  const endsAt = parseDateInput(String(formData.get("endsAt") ?? ""));

  if (!id) return { error: "Missing banner identifier." };
  if (!title) return { error: "Title is required." };
  if (!imageUrl) return { error: "Image URL is required." };
  if (!BANNER_PLACEMENTS.includes(placement)) return { error: "Invalid banner placement." };
  if (!BANNER_STATUSES.includes(status)) return { error: "Invalid banner status." };
  if (startsAt && endsAt && endsAt < startsAt) return { error: "End date must be after the start date." };

  const { data: prev } = await supabaseAdmin
    .from("banners")
    .select("title, image_url, link_url, placement, status, starts_at, ends_at")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabaseAdmin
    .from("banners")
    .update({
      title,
      image_url: imageUrl,
      link_url: linkUrl || null,
      placement,
      status,
      starts_at: startsAt,
      ends_at: endsAt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return { error: `Failed to update banner: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "BANNER_UPDATE",
    entity: "banner",
    entity_id: id,
    previous_value: prev ?? null,
    new_value: { title, placement, status },
  });
  revalidatePath("/");
  revalidatePath("/admin/cms/banners");
  return { success: `Banner "${title}" updated.` };
}

export async function deleteBannerAction(_: BannerResult, formData: FormData): Promise<BannerResult> {
  const admin = await requireAdmin("cms");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Missing banner identifier." };

  const { data: prev } = await supabaseAdmin
    .from("banners")
    .select("title, placement, status")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabaseAdmin.from("banners").delete().eq("id", id);
  if (error) return { error: `Failed to delete banner: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "BANNER_DELETE",
    entity: "banner",
    entity_id: id,
    previous_value: prev ?? null,
  });
  revalidatePath("/");
  revalidatePath("/admin/cms/banners");
  return { success: `Banner "${prev?.title ?? id}" deleted.` };
}

/* ──────────────────────────────────────────────────────────────
   CMS Announcements — running-text marquee (admin-managed ticker)
   ────────────────────────────────────────────────────────────── */

export type AnnouncementResult = { error?: string; success?: string };

const ANNOUNCEMENT_SPEEDS = ["slow", "normal", "fast"];
const ANNOUNCEMENT_STYLES = ["default", "highlight", "urgent"];

export async function createAnnouncementAction(_: AnnouncementResult, formData: FormData): Promise<AnnouncementResult> {
  const admin = await requireAdmin("cms");
  const textId = String(formData.get("textId") ?? "").trim();
  const textEn = String(formData.get("textEn") ?? "").trim();
  const linkUrl = String(formData.get("linkUrl") ?? "").trim();
  const bgColor = String(formData.get("bgColor") ?? "").trim();
  const textColor = String(formData.get("textColor") ?? "").trim();
  const speed = String(formData.get("speed") ?? "normal").trim();
  const style = String(formData.get("style") ?? "default").trim();
  const isActive = formData.get("isActive") === "on";
  const startsAt = parseDateInput(String(formData.get("startsAt") ?? ""));
  const endsAt = parseDateInput(String(formData.get("endsAt") ?? ""));

  const richId = sanitizeRichText(textId, true);
  const richEn = sanitizeRichText(textEn, true);
  if (!richId.textLength) return { error: "Announcement text (Indonesian) is required." };
  if (!ANNOUNCEMENT_SPEEDS.includes(speed)) return { error: "Invalid scroll speed." };
  if (!ANNOUNCEMENT_STYLES.includes(style)) return { error: "Invalid announcement style." };
  if (bgColor && !isHexColor(bgColor)) return { error: "Background color must be a hex value like #0f172a." };
  if (textColor && !isHexColor(textColor)) return { error: "Text color must be a hex value like #ffffff." };
  if (startsAt && endsAt && endsAt < startsAt) return { error: "End date must be after the start date." };

  const { data: created, error } = await supabaseAdmin
    .from("announcement_banners")
    .insert({
      text_id: richId.html,
      text_en: richEn.html,
      link_url: linkUrl || null,
      speed,
      style,
      bg_color: bgColor || null,
      text_color: textColor || null,
      is_active: isActive,
      starts_at: startsAt,
      ends_at: endsAt,
    })
    .select("id")
    .single();
  if (error) return { error: `Failed to create announcement: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "ANNOUNCEMENT_CREATE",
    entity: "announcement_banner",
    entity_id: created.id,
    new_value: { text_id: richId.html, text_en: richEn.html, speed, style, bg_color: bgColor || null, text_color: textColor || null, is_active: isActive },
  });
  revalidatePath("/");
  revalidatePath("/admin/cms/announcements");
  return { success: `Announcement created and ${isActive ? "published" : "saved as inactive"}.` };
}

export async function updateAnnouncementAction(_: AnnouncementResult, formData: FormData): Promise<AnnouncementResult> {
  const admin = await requireAdmin("cms");
  const id = String(formData.get("id") ?? "").trim();
  const textId = String(formData.get("textId") ?? "").trim();
  const textEn = String(formData.get("textEn") ?? "").trim();
  const linkUrl = String(formData.get("linkUrl") ?? "").trim();
  const bgColor = String(formData.get("bgColor") ?? "").trim();
  const textColor = String(formData.get("textColor") ?? "").trim();
  const speed = String(formData.get("speed") ?? "normal").trim();
  const style = String(formData.get("style") ?? "default").trim();
  const isActive = formData.get("isActive") === "on";
  const startsAt = parseDateInput(String(formData.get("startsAt") ?? ""));
  const endsAt = parseDateInput(String(formData.get("endsAt") ?? ""));

  if (!id) return { error: "Missing announcement identifier." };
  const richId = sanitizeRichText(textId, true);
  const richEn = sanitizeRichText(textEn, true);
  if (!richId.textLength) return { error: "Announcement text (Indonesian) is required." };
  if (!ANNOUNCEMENT_SPEEDS.includes(speed)) return { error: "Invalid scroll speed." };
  if (!ANNOUNCEMENT_STYLES.includes(style)) return { error: "Invalid announcement style." };
  if (bgColor && !isHexColor(bgColor)) return { error: "Background color must be a hex value like #0f172a." };
  if (textColor && !isHexColor(textColor)) return { error: "Text color must be a hex value like #ffffff." };
  if (startsAt && endsAt && endsAt < startsAt) return { error: "End date must be after the start date." };

  const { data: prev } = await supabaseAdmin
    .from("announcement_banners")
    .select("text_id, text_en, link_url, speed, style, bg_color, text_color, is_active, starts_at, ends_at")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabaseAdmin
    .from("announcement_banners")
    .update({
      text_id: richId.html,
      text_en: richEn.html,
      link_url: linkUrl || null,
      speed,
      style,
      bg_color: bgColor || null,
      text_color: textColor || null,
      is_active: isActive,
      starts_at: startsAt,
      ends_at: endsAt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return { error: `Failed to update announcement: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "ANNOUNCEMENT_UPDATE",
    entity: "announcement_banner",
    entity_id: id,
    previous_value: prev ?? null,
    new_value: { text_id: richId.html, text_en: richEn.html, speed, style, bg_color: bgColor || null, text_color: textColor || null, is_active: isActive },
  });
  revalidatePath("/");
  revalidatePath("/admin/cms/announcements");
  return { success: "Announcement updated." };
}

export async function deleteAnnouncementAction(_: AnnouncementResult, formData: FormData): Promise<AnnouncementResult> {
  const admin = await requireAdmin("cms");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Missing announcement identifier." };

  const { data: prev } = await supabaseAdmin
    .from("announcement_banners")
    .select("text_id, is_active")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabaseAdmin.from("announcement_banners").delete().eq("id", id);
  if (error) return { error: `Failed to delete announcement: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "ANNOUNCEMENT_DELETE",
    entity: "announcement_banner",
    entity_id: id,
    previous_value: prev ?? null,
  });
  revalidatePath("/");
  revalidatePath("/admin/cms/announcements");
  return { success: "Announcement deleted." };
}

/* ──────────────────────────────────────────────────────────────
   CMS Testimonials — social proof quotes & reviews
   ────────────────────────────────────────────────────────────── */

export type TestimonialResult = { error?: string; success?: string; id?: string };

const VALID_TESTIMONIAL_TAGS = ["seeker", "employer", "general"] as const;

export async function createTestimonialAction(_: TestimonialResult, formData: FormData): Promise<TestimonialResult> {
  const admin = await requireAdmin("cms");
  const name = String(formData.get("name") ?? "").trim();
  const roleId = String(formData.get("roleId") ?? "").trim();
  const roleEn = String(formData.get("roleEn") ?? "").trim();
  const company = String(formData.get("company") ?? "").trim() || null;
  const avatarUrl = String(formData.get("avatarUrl") ?? "").trim() || null;
  const ratingRaw = parseInt(String(formData.get("rating") ?? "5"), 10);
  const rating = isNaN(ratingRaw) ? 5 : Math.max(1, Math.min(5, ratingRaw));
  const tagRaw = String(formData.get("tag") ?? "seeker").trim().toLowerCase();
  const tag = (VALID_TESTIMONIAL_TAGS as readonly string[]).includes(tagRaw) ? tagRaw : "seeker";
  const contentId = String(formData.get("contentId") ?? "").trim();
  const contentEn = String(formData.get("contentEn") ?? "").trim();
  const isActive = formData.get("isActive") === "on";
  const displayOrderRaw = parseInt(String(formData.get("displayOrder") ?? "0"), 10);
  const displayOrder = isNaN(displayOrderRaw) ? 0 : displayOrderRaw;

  if (!name) return { error: "Nama pengisi testimoni wajib diisi." };
  if (!roleId) return { error: "Posisi / peran (Bahasa Indonesia) wajib diisi." };
  if (!contentId) return { error: "Isi testimoni (Bahasa Indonesia) wajib diisi." };

  const { data: created, error } = await supabaseAdmin
    .from("testimonials")
    .insert({
      name,
      role_id: roleId,
      role_en: roleEn,
      company,
      avatar_url: avatarUrl,
      rating,
      tag,
      content_id: contentId,
      content_en: contentEn,
      is_active: isActive,
      display_order: displayOrder,
    })
    .select("id")
    .single();

  if (error) return { error: `Gagal membuat testimoni: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "CREATE_TESTIMONIAL",
    entity: "testimonial",
    entity_id: created.id,
    new_value: { name, role_id: roleId, rating, tag, is_active: isActive, display_order: displayOrder },
  });

  revalidatePath("/");
  revalidatePath("/admin/cms/testimonials");
  return { success: `Testimoni dari "${name}" berhasil ditambahkan.`, id: created.id };
}

export async function updateTestimonialAction(_: TestimonialResult, formData: FormData): Promise<TestimonialResult> {
  const admin = await requireAdmin("cms");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Identitas testimoni tidak ditemukan." };

  const name = String(formData.get("name") ?? "").trim();
  const roleId = String(formData.get("roleId") ?? "").trim();
  const roleEn = String(formData.get("roleEn") ?? "").trim();
  const company = String(formData.get("company") ?? "").trim() || null;
  const avatarUrl = String(formData.get("avatarUrl") ?? "").trim() || null;
  const ratingRaw = parseInt(String(formData.get("rating") ?? "5"), 10);
  const rating = isNaN(ratingRaw) ? 5 : Math.max(1, Math.min(5, ratingRaw));
  const tagRaw = String(formData.get("tag") ?? "seeker").trim().toLowerCase();
  const tag = (VALID_TESTIMONIAL_TAGS as readonly string[]).includes(tagRaw) ? tagRaw : "seeker";
  const contentId = String(formData.get("contentId") ?? "").trim();
  const contentEn = String(formData.get("contentEn") ?? "").trim();
  const isActive = formData.get("isActive") === "on";
  const displayOrderRaw = parseInt(String(formData.get("displayOrder") ?? "0"), 10);
  const displayOrder = isNaN(displayOrderRaw) ? 0 : displayOrderRaw;

  if (!name) return { error: "Nama pengisi testimoni wajib diisi." };
  if (!roleId) return { error: "Posisi / peran (Bahasa Indonesia) wajib diisi." };
  if (!contentId) return { error: "Isi testimoni (Bahasa Indonesia) wajib diisi." };

  const { data: prev } = await supabaseAdmin
    .from("testimonials")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabaseAdmin
    .from("testimonials")
    .update({
      name,
      role_id: roleId,
      role_en: roleEn,
      company,
      avatar_url: avatarUrl,
      rating,
      tag,
      content_id: contentId,
      content_en: contentEn,
      is_active: isActive,
      display_order: displayOrder,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) return { error: `Gagal memperbarui testimoni: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "EDIT_TESTIMONIAL",
    entity: "testimonial",
    entity_id: id,
    previous_value: prev ?? null,
    new_value: { name, role_id: roleId, rating, tag, is_active: isActive, display_order: displayOrder },
  });

  revalidatePath("/");
  revalidatePath("/admin/cms/testimonials");
  return { success: `Testimoni dari "${name}" berhasil diperbarui.` };
}

export async function deleteTestimonialAction(_: TestimonialResult, formData: FormData): Promise<TestimonialResult> {
  const admin = await requireAdmin("cms");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Identitas testimoni tidak ditemukan." };

  const { data: prev } = await supabaseAdmin
    .from("testimonials")
    .select("name, is_active")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabaseAdmin
    .from("testimonials")
    .delete()
    .eq("id", id);

  if (error) return { error: `Gagal menghapus testimoni: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "DELETE_TESTIMONIAL",
    entity: "testimonial",
    entity_id: id,
    previous_value: prev ?? null,
  });

  revalidatePath("/");
  revalidatePath("/admin/cms/testimonials");
  return { success: `Testimoni "${prev?.name ?? id}" berhasil dihapus.` };
}

export async function toggleTestimonialActiveAction(id: string, nextActive: boolean): Promise<TestimonialResult> {
  const admin = await requireAdmin("cms");
  if (!id) return { error: "Identitas testimoni tidak ditemukan." };

  const { error } = await supabaseAdmin
    .from("testimonials")
    .update({ is_active: nextActive, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { error: `Gagal mengubah status testimoni: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "EDIT_TESTIMONIAL",
    entity: "testimonial",
    entity_id: id,
    new_value: { is_active: nextActive },
  });

  revalidatePath("/");
  revalidatePath("/admin/cms/testimonials");
  return { success: `Status testimoni berhasil diubah ke ${nextActive ? "Aktif" : "Nonaktif"}.` };
}

/* ──────────────────────────────────────────────────────────────
   CMS Translations — spec §38
   ────────────────────────────────────────────────────────────── */

export type TranslationResult = { error?: string; success?: string };

export async function upsertTranslationAction(_: TranslationResult, formData: FormData): Promise<TranslationResult> {
  const admin = await requireAdmin("cms");
  const id = String(formData.get("id") ?? "").trim();
  const namespace = String(formData.get("namespace") ?? "").trim().toLowerCase();
  const key = String(formData.get("key") ?? "").trim();
  const valueId = String(formData.get("valueId") ?? "").trim();
  const valueEn = String(formData.get("valueEn") ?? "").trim();

  if (!namespace || !key || !valueId || !valueEn) {
    return { error: "Namespace, key, and both language values are required." };
  }

  if (id) {
    const { data: prev } = await supabaseAdmin
      .from("translations")
      .select("namespace, key, value_id, value_en")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabaseAdmin
      .from("translations")
      .update({ namespace, key, value_id: valueId, value_en: valueEn })
      .eq("id", id);
    if (error) return { error: `Failed to update translation: ${error.message}` };

    await supabaseAdmin.from("audit_logs").insert({
      admin_id: admin.id,
      action: "TRANSLATION_UPDATE",
      entity: "translation",
      entity_id: id,
      previous_value: prev ?? null,
      new_value: { namespace, key, value_id: valueId, value_en: valueEn },
    });
    revalidatePath("/");
    revalidatePath("/jobs");
    return { success: `Translation "${namespace}.${key}" updated.` };
  }

  const { error } = await supabaseAdmin
    .from("translations")
    .insert({ namespace, key, value_id: valueId, value_en: valueEn });
  if (error) {
    return {
      error: error.code === "23505"
        ? `A translation for "${namespace}.${key}" already exists.`
        : `Failed to create translation: ${error.message}`,
    };
  }

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "TRANSLATION_CREATE",
    entity: "translation",
    entity_id: `${namespace}.${key}`,
    new_value: { namespace, key, value_id: valueId, value_en: valueEn },
  });
  revalidatePath("/");
  revalidatePath("/jobs");
  return { success: `Translation "${namespace}.${key}" created.` };
}

export async function deleteTranslationAction(_: TranslationResult, formData: FormData): Promise<TranslationResult> {
  const admin = await requireAdmin("cms");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Missing translation identifier." };

  const { data: prev } = await supabaseAdmin
    .from("translations")
    .select("namespace, key, value_id, value_en")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabaseAdmin.from("translations").delete().eq("id", id);
  if (error) return { error: `Failed to delete translation: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "TRANSLATION_DELETE",
    entity: "translation",
    entity_id: id,
    previous_value: prev ?? null,
  });
  revalidatePath("/");
  revalidatePath("/jobs");
  return { success: `Translation "${prev?.namespace ?? ""}.${prev?.key ?? id}" deleted.` };
}

/* ──────────────────────────────────────────────────────────────
   CMS Settings — spec §54
   ────────────────────────────────────────────────────────────── */

export type CmsSettingResult = { error?: string; success?: string };

export async function updateCmsSettingAction(_: CmsSettingResult, formData: FormData): Promise<CmsSettingResult> {
  const admin = await requireAdmin("cms");
  const key = String(formData.get("key") ?? "").trim();
  const rawValue = String(formData.get("value") ?? "").trim();
  if (!key) return { error: "Setting key is required." };

  // Values are stored as JSONB; accept raw JSON or fall back to a plain string.
  let value: unknown;
  try {
    value = JSON.parse(rawValue);
  } catch {
    value = rawValue;
  }

  const { data: prev } = await supabaseAdmin
    .from("cms_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();

  const { error } = await supabaseAdmin
    .from("cms_settings")
    .upsert({ key, value, updated_by: admin.id, updated_at: new Date().toISOString() });
  if (error) return { error: `Failed to save setting: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "CMS_SETTING_UPDATE",
    entity: "cms_setting",
    entity_id: key,
    previous_value: prev ?? null,
    new_value: { value },
  });
  revalidatePath("/");
  revalidatePath("/admin/cms/settings");
  return { success: `Setting "${key}" saved.` };
}

export async function deleteCmsSettingAction(_: CmsSettingResult, formData: FormData): Promise<CmsSettingResult> {
  const admin = await requireAdmin("cms");
  const key = String(formData.get("key") ?? "").trim();
  if (!key) return { error: "Missing setting key." };

  const { data: prev } = await supabaseAdmin
    .from("cms_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();

  const { error } = await supabaseAdmin.from("cms_settings").delete().eq("key", key);
  if (error) return { error: `Failed to delete setting: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "CMS_SETTING_DELETE",
    entity: "cms_setting",
    entity_id: key,
    previous_value: prev ?? null,
  });
  revalidatePath("/");
  revalidatePath("/admin/cms/settings");
  return { success: `Setting "${key}" deleted.` };
}

/* ──────────────────────────────────────────────────────────────
   Job Packages — pricing CRUD (spec §3, §55)
   ────────────────────────────────────────────────────────────── */

export type PackageResult = { error?: string; success?: string };

const PACKAGE_TIERS = ["normal", "featured", "premium"];

function parseLines(raw: string): string[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export async function upsertPackageAction(_: PackageResult, formData: FormData): Promise<PackageResult> {
  const admin = await requireAdmin("jobs");
  const id = String(formData.get("id") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const priceIdr = parseInt(String(formData.get("priceIdr") ?? ""), 10);
  const durationDays = parseInt(String(formData.get("durationDays") ?? ""), 10);
  const featuredDays = parseInt(String(formData.get("featuredDays") ?? "0"), 10);
  const tier = String(formData.get("tier") ?? "normal").trim().toLowerCase();
  const tagline = String(formData.get("tagline") ?? "").trim();
  const features = parseLines(String(formData.get("features") ?? ""));
  const sortOrder = parseInt(String(formData.get("sortOrder") ?? "0"), 10);
  const isActive = String(formData.get("isActive") ?? "") === "on";
  const promoPriceRaw = String(formData.get("promoPriceIdr") ?? "").trim();
  const promoPercentRaw = String(formData.get("promoPercent") ?? "").trim();
  const promoPriceIdr = promoPriceRaw ? parseInt(promoPriceRaw, 10) : null;
  const promoPercent = promoPercentRaw ? parseInt(promoPercentRaw, 10) : null;



  if (!code) return { error: "Package code is required (e.g. BASIC)." };
  if (isNaN(priceIdr) || priceIdr < 0) return { error: "Price must be a non-negative number." };
  if (isNaN(durationDays) || durationDays <= 0) return { error: "Duration must be at least 1 day." };
  if (isNaN(featuredDays) || featuredDays < 0) return { error: "Featured days must be zero or more." };
  if (!PACKAGE_TIERS.includes(tier)) return { error: "Invalid tier." };
  if (promoPriceIdr !== null && (isNaN(promoPriceIdr) || promoPriceIdr < 0)) return { error: "Promo price must be a non-negative number." };
  if (promoPriceIdr !== null && promoPriceIdr >= priceIdr) return { error: "Promo price must be lower than the regular price." };
  if (promoPercent !== null && (isNaN(promoPercent) || promoPercent < 1 || promoPercent > 100)) return { error: "Promo discount must be between 1 and 100 (100 = free)." };

  const values = {
    code,
    price_idr: priceIdr,
    duration_days: durationDays,
    featured_days: featuredDays,
    tier,
    tagline,
    features,
    is_active: isActive,
    sort_order: isNaN(sortOrder) ? 0 : sortOrder,
    promo_price_idr: promoPriceIdr,
    promo_percent: promoPercent,
  };

  if (id) {
    const { data: prev } = await supabaseAdmin.from("job_packages").select("*").eq("id", id).maybeSingle();
    const { error } = await supabaseAdmin
      .from("job_packages")
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) return { error: `Failed to update package: ${error.message}` };
    await supabaseAdmin.from("audit_logs").insert({
      admin_id: admin.id, action: "PACKAGE_UPDATE", entity: "job_package", entity_id: id,
      previous_value: prev ?? null, new_value: values,
    });
    revalidatePath("/"); revalidatePath("/post-job"); revalidatePath("/pricing"); revalidatePath("/admin/packages");
    return { success: `Package "${code}" updated.` };
  }

  const { data: created, error } = await supabaseAdmin
    .from("job_packages")
    .insert(values)
    .select("id")
    .single();
  if (error) {
    return { error: error.code === "23505" ? `Package code "${code}" already exists.` : `Failed to create package: ${error.message}` };
  }
  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "PACKAGE_CREATE", entity: "job_package", entity_id: created.id,
    new_value: values,
  });
  revalidatePath("/"); revalidatePath("/post-job"); revalidatePath("/pricing"); revalidatePath("/admin/packages");
  return { success: `Package "${code}" created.` };
}

/**
 * CV Maker pricing (spec §54, §6).
 *
 * Setting the price to 0 — or a 100% promo — makes the CV free. The checkout
 * total then computes to 0 and the order is settled INSIDE the application, so
 * Midtrans is never called (see settleZeroTotalPayment).
 */
export async function upsertCvProductAction(formData: FormData): Promise<{ success?: string; error?: string }> {
  const admin = await requireAdmin("jobs");
  const id = String(formData.get("id") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim().toUpperCase() || "CV_EXPORT";
  const priceIdr = parseInt(String(formData.get("priceIdr") ?? ""), 10);
  const tagline = String(formData.get("tagline") ?? "").trim();
  const features = parseLines(String(formData.get("features") ?? ""));
  const isActive = String(formData.get("isActive") ?? "") === "on";
  const promoPriceRaw = String(formData.get("promoPriceIdr") ?? "").trim();
  const promoPercentRaw = String(formData.get("promoPercent") ?? "").trim();
  const promoPriceIdr = promoPriceRaw ? parseInt(promoPriceRaw, 10) : null;
  const promoPercent = promoPercentRaw ? parseInt(promoPercentRaw, 10) : null;

  if (!id) return { error: "Missing CV product id." };
  if (isNaN(priceIdr) || priceIdr < 0) return { error: "Price must be zero or more." };
  if (promoPriceIdr !== null && (isNaN(promoPriceIdr) || promoPriceIdr < 0)) {
    return { error: "Promo price must be zero or more." };
  }
  if (promoPriceIdr !== null && promoPriceIdr >= priceIdr) {
    return { error: "Promo price must be lower than the regular price." };
  }
  if (promoPercent !== null && (isNaN(promoPercent) || promoPercent < 1 || promoPercent > 100)) {
    return { error: "Promo discount must be between 1 and 100 (100 = free)." };
  }

  const isFree = priceIdr === 0 || promoPriceIdr === 0 || promoPercent === 100;
  const values = {
    code,
    price_idr: priceIdr,
    tagline,
    features,
    is_active: isActive,
    promo_price_idr: promoPriceIdr,
    promo_percent: promoPercent,
  };

  const { data: prev } = await supabaseAdmin.from("cv_products").select("*").eq("id", id).maybeSingle();
  const { error } = await supabaseAdmin
    .from("cv_products")
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: `Failed to update CV product: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "CHANGE_PRICING",
    entity: "cv_product",
    entity_id: id,
    previous_value: prev ?? null,
    new_value: values,
  });

  revalidatePath("/cv");
  revalidatePath("/admin/packages");
  return { success: `CV product "${code}" updated${isFree ? " — now free (gateway bypassed)" : ""}.` };
}

export async function deletePackageAction(_: PackageResult, formData: FormData): Promise<PackageResult> {
  const admin = await requireAdmin("jobs");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Missing package identifier." };

  const { data: prev } = await supabaseAdmin.from("job_packages").select("code").eq("id", id).maybeSingle();
  const { error } = await supabaseAdmin.from("job_packages").delete().eq("id", id);
  if (error) return { error: `Failed to delete package: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "PACKAGE_DELETE", entity: "job_package", entity_id: id,
    previous_value: prev ?? null,
  });
  revalidatePath("/"); revalidatePath("/post-job"); revalidatePath("/pricing"); revalidatePath("/admin/packages");
  return { success: `Package "${prev?.code ?? id}" deleted.` };
}

/* ──────────────────────────────────────────────────────────────
   Job Categories — taxonomy CRUD (spec §20)
   ────────────────────────────────────────────────────────────── */

export type CategoryResult = { error?: string; success?: string };

function slugify(raw: string): string {
  return raw.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export async function upsertCategoryAction(_: CategoryResult, formData: FormData): Promise<CategoryResult> {
  const admin = await requireAdmin("jobs");
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const slugInput = String(formData.get("slug") ?? "").trim();
  const nameEn = String(formData.get("nameEn") ?? "").trim();
  const icon = String(formData.get("icon") ?? "Briefcase").trim() || "Briefcase";
  const sortOrder = parseInt(String(formData.get("sortOrder") ?? "0"), 10);
  const isActive = String(formData.get("isActive") ?? "") === "on";

  if (!name) return { error: "Category name is required." };
  const slug = slugify(slugInput || name);
  if (!slug) return { error: "Could not derive a valid slug." };

  const values = {
    slug,
    name,
    name_en: nameEn,
    icon,
    sort_order: isNaN(sortOrder) ? 0 : sortOrder,
    is_active: isActive,
  };

  if (id) {
    const { data: prev } = await supabaseAdmin.from("job_categories").select("*").eq("id", id).maybeSingle();
    const { error } = await supabaseAdmin.from("job_categories").update(values).eq("id", id);
    if (error) return { error: `Failed to update category: ${error.message}` };
    await supabaseAdmin.from("audit_logs").insert({
      admin_id: admin.id, action: "CATEGORY_UPDATE", entity: "job_category", entity_id: id,
      previous_value: prev ?? null, new_value: values,
    });
    revalidatePath("/"); revalidatePath("/jobs"); revalidatePath("/categories"); revalidatePath("/admin/categories");
    return { success: `Category "${name}" updated.` };
  }

  const { data: created, error } = await supabaseAdmin
    .from("job_categories").insert(values).select("id").single();
  if (error) {
    return { error: error.code === "23505" ? `Slug "${slug}" already exists.` : `Failed to create category: ${error.message}` };
  }
  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "CATEGORY_CREATE", entity: "job_category", entity_id: created.id,
    new_value: values,
  });
  revalidatePath("/"); revalidatePath("/jobs"); revalidatePath("/categories"); revalidatePath("/admin/categories");
  return { success: `Category "${name}" created.` };
}

export async function deleteCategoryAction(_: CategoryResult, formData: FormData): Promise<CategoryResult> {
  const admin = await requireAdmin("jobs");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Missing category identifier." };

  const { data: prev } = await supabaseAdmin.from("job_categories").select("name, slug").eq("id", id).maybeSingle();
  const { error } = await supabaseAdmin.from("job_categories").delete().eq("id", id);
  if (error) return { error: `Failed to delete category: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "CATEGORY_DELETE", entity: "job_category", entity_id: id,
    previous_value: prev ?? null,
  });
  revalidatePath("/"); revalidatePath("/jobs"); revalidatePath("/categories"); revalidatePath("/admin/categories");
  return { success: `Category "${prev?.name ?? id}" deleted.` };
}

/* ──────────────────────────────────────────────────────────────
   Job Locations — taxonomy CRUD (spec §19)
   ────────────────────────────────────────────────────────────── */

export type LocationResult = { error?: string; success?: string };

export async function upsertLocationAction(_: LocationResult, formData: FormData): Promise<LocationResult> {
  const admin = await requireAdmin("jobs");
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const slugInput = String(formData.get("slug") ?? "").trim();
  const nameEn = String(formData.get("nameEn") ?? "").trim();
  const areas = parseLines(String(formData.get("areas") ?? ""));
  const sortOrder = parseInt(String(formData.get("sortOrder") ?? "0"), 10);
  const isActive = String(formData.get("isActive") ?? "") === "on";

  if (!name) return { error: "Location name (regency) is required." };
  const slug = slugify(slugInput || name);
  if (!slug) return { error: "Could not derive a valid slug." };

  const values = {
    slug,
    name,
    name_en: nameEn,
    areas,
    sort_order: isNaN(sortOrder) ? 0 : sortOrder,
    is_active: isActive,
  };

  if (id) {
    const { data: prev } = await supabaseAdmin.from("job_locations").select("*").eq("id", id).maybeSingle();
    const { error } = await supabaseAdmin.from("job_locations").update(values).eq("id", id);
    if (error) return { error: `Failed to update location: ${error.message}` };
    await supabaseAdmin.from("audit_logs").insert({
      admin_id: admin.id, action: "LOCATION_UPDATE", entity: "job_location", entity_id: id,
      previous_value: prev ?? null, new_value: values,
    });
    revalidatePath("/"); revalidatePath("/jobs"); revalidatePath("/admin/locations");
    return { success: `Location "${name}" updated.` };
  }

  const { data: created, error } = await supabaseAdmin
    .from("job_locations").insert(values).select("id").single();
  if (error) {
    return { error: error.code === "23505" ? `Slug "${slug}" already exists.` : `Failed to create location: ${error.message}` };
  }
  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "LOCATION_CREATE", entity: "job_location", entity_id: created.id,
    new_value: values,
  });
  revalidatePath("/"); revalidatePath("/jobs"); revalidatePath("/admin/locations");
  return { success: `Location "${name}" created.` };
}

export async function deleteLocationAction(_: LocationResult, formData: FormData): Promise<LocationResult> {
  const admin = await requireAdmin("jobs");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Missing location identifier." };

  const { data: prev } = await supabaseAdmin.from("job_locations").select("name, slug").eq("id", id).maybeSingle();
  const { error } = await supabaseAdmin.from("job_locations").delete().eq("id", id);
  if (error) return { error: `Failed to delete location: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "LOCATION_DELETE", entity: "job_location", entity_id: id,
    previous_value: prev ?? null,
  });
  revalidatePath("/"); revalidatePath("/jobs"); revalidatePath("/admin/locations");
  return { success: `Location "${prev?.name ?? id}" deleted.` };
}

/* ──────────────────────────────────────────────────────────────
   Companies — management & blacklist (spec §31, §56)
   ────────────────────────────────────────────────────────────── */

export type CompanyResult = { error?: string; success?: string };

export async function updateCompanyAction(_: CompanyResult, formData: FormData): Promise<CompanyResult> {
  const admin = await requireAdmin("jobs");
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const logoUrl = String(formData.get("logoUrl") ?? "").trim();
  const website = String(formData.get("website") ?? "").trim();
  const instagram = String(formData.get("instagram") ?? "").trim();
  const contactEmail = String(formData.get("contactEmail") ?? "").trim();
  const contactPhone = String(formData.get("contactPhone") ?? "").trim();

  if (!id) return { error: "Missing company identifier." };
  if (!name) return { error: "Company name is required." };

  const { data: prev } = await supabaseAdmin.from("companies").select("*").eq("id", id).maybeSingle();

  const { error } = await supabaseAdmin
    .from("companies")
    .update({
      name,
      // keep dup-detection in sync with the name (§56)
      name_normalized: name.toLowerCase().replace(/\s+/g, " ").trim(),
      description,
      logo_url: logoUrl || null,
      website: website || null,
      instagram: instagram || null,
      contact_email: contactEmail || null,
      contact_phone: contactPhone || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) {
    return { error: error.code === "23505" ? "Another company already uses this name + contact phone combination." : `Failed to update company: ${error.message}` };
  }

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "COMPANY_UPDATE", entity: "company", entity_id: id,
    previous_value: prev ?? null, new_value: { name, contact_email: contactEmail || null },
  });
  revalidatePath("/admin/companies"); revalidatePath("/jobs"); revalidatePath("/");
  return { success: `Company "${name}" updated.` };
}

export async function toggleCompanyBlacklistAction(_: CompanyResult, formData: FormData): Promise<CompanyResult> {
  const admin = await requireAdmin("jobs");
  const id = String(formData.get("id") ?? "").trim();
  const blacklist = String(formData.get("blacklist") ?? "") === "true";
  if (!id) return { error: "Missing company identifier." };

  const { data: prev } = await supabaseAdmin.from("companies").select("name, is_blacklisted").eq("id", id).maybeSingle();

  const { error } = await supabaseAdmin
    .from("companies")
    .update({ is_blacklisted: blacklist, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: `Failed to update blacklist status: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: blacklist ? "COMPANY_BLACKLIST" : "COMPANY_UNBLACKLIST",
    entity: "company",
    entity_id: id,
    previous_value: prev ?? null,
    new_value: { is_blacklisted: blacklist },
  });
  revalidatePath("/admin/companies"); revalidatePath("/jobs");
  return { success: blacklist ? "Company blacklisted." : "Company removed from blacklist." };
}

/* ──────────────────────────────────────────────────────────────
   System Settings — spec §81 / platform config
   ────────────────────────────────────────────────────────────── */

export type SystemSettingResult = { error?: string; success?: string };

export async function updateSystemSettingAction(_: SystemSettingResult, formData: FormData): Promise<SystemSettingResult> {
  const admin = await requireAdmin("settings");
  const key = String(formData.get("key") ?? "").trim();
  const rawValue = String(formData.get("value") ?? "").trim();
  if (!key) return { error: "Setting key is required." };

  let value: unknown;
  try {
    value = JSON.parse(rawValue);
  } catch {
    value = rawValue;
  }

  const { data: prev } = await supabaseAdmin.from("system_settings").select("value").eq("key", key).maybeSingle();
  const { error } = await supabaseAdmin
    .from("system_settings")
    .upsert({ key, value, updated_by: admin.id, updated_at: new Date().toISOString() });
  if (error) return { error: `Failed to save setting: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "SYSTEM_SETTING_UPDATE", entity: "system_setting", entity_id: key,
    previous_value: prev ?? null, new_value: { value },
  });
  revalidatePath("/"); revalidatePath("/admin/settings");
  return { success: `System setting "${key}" saved.` };
}

export async function deleteSystemSettingAction(_: SystemSettingResult, formData: FormData): Promise<SystemSettingResult> {
  const admin = await requireAdmin("settings");
  const key = String(formData.get("key") ?? "").trim();
  if (!key) return { error: "Missing setting key." };

  const { data: prev } = await supabaseAdmin.from("system_settings").select("value").eq("key", key).maybeSingle();
  const { error } = await supabaseAdmin.from("system_settings").delete().eq("key", key);
  if (error) return { error: `Failed to delete setting: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "SYSTEM_SETTING_DELETE", entity: "system_setting", entity_id: key,
    previous_value: prev ?? null,
  });
  revalidatePath("/"); revalidatePath("/admin/settings");
  return { success: `System setting "${key}" deleted.` };
}
/* ──────────────────────────────────────────────────────────────
   Typed Settings — unified admin settings form (spec §54, §81).
   Maps friendly form fields to cms_settings / system_settings so
   admins never type raw JSON.
   ────────────────────────────────────────────────────────────── */

export type SettingsResult = { error?: string; success?: string };

export async function updateSettingsAction(_: SettingsResult, formData: FormData): Promise<SettingsResult> {
  const admin = await requireAdmin("settings");
  const section = String(formData.get("section") ?? "").trim();

  const upsertAndAudit = async (
    table: "cms_settings" | "system_settings",
    key: string,
    value: unknown,
    action: "CMS_SETTING_UPDATE" | "SYSTEM_SETTING_UPDATE"
  ): Promise<string | null> => {
    const { data: prev } = await supabaseAdmin
      .from(table)
      .select("value")
      .eq("key", key)
      .maybeSingle();
    const { error } = await supabaseAdmin
      .from(table)
      .upsert({ key, value, updated_by: admin.id, updated_at: new Date().toISOString() });
    if (error) return error.message;
    await supabaseAdmin.from("audit_logs").insert({
      admin_id: admin.id,
      action,
      entity: table === "cms_settings" ? "cms_setting" : "system_setting",
      entity_id: key,
      previous_value: prev ?? null,
      new_value: { value },
    });
    return null;
  };

  if (section === "general") {
    const fields: [string, string][] = [
      ["site_name", "Site name"],
      ["site_tagline", "Tagline"],
      ["contact_email", "Contact email"],
      ["contact_address", "Contact address"],
      ["contact_whatsapp", "WhatsApp number"],
      ["contact_instagram", "Instagram"],
    ];
    for (const [key, label] of fields) {
      const value = String(formData.get(key) ?? "").trim();
      const err = await upsertAndAudit("cms_settings", key, value, "CMS_SETTING_UPDATE");
      if (err) return { error: `Failed to save ${label}: ${err}` };
    }

    // Moderation notification email (writes system_settings)
    const modEmail = String(formData.get("moderation_notification_email") ?? "").trim();
    if (modEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(modEmail)) {
      return { error: "Moderation notification email must be a valid email address." };
    }
    const err = await upsertAndAudit("system_settings", "moderation_notification_email", modEmail, "SYSTEM_SETTING_UPDATE");
    if (err) return { error: `Failed to save moderation notification email: ${err}` };
  } else if (section === "branding") {
    const fields: [string, string][] = [
      ["site_logo_url", "Site logo URL"],
      ["favicon_url", "Favicon URL"],
    ];
    for (const [key, label] of fields) {
      const value = String(formData.get(key) ?? "").trim();
      if (value && !/^https?:\/\//i.test(value)) {
        return { error: `${label} must be a valid http(s) URL.` };
      }
      const err = await upsertAndAudit("cms_settings", key, value, "CMS_SETTING_UPDATE");
      if (err) return { error: `Failed to save ${label}: ${err}` };
    }
  } else if (section === "lifecycle") {
    const fields: [string, string][] = [
      ["job_archive_after_days", "Days a closed listing stays visible before archiving"],
      ["payment_expiry_hours", "Hours before an unpaid payment expires"],
      ["posting_max_active_per_company", "Max active listings per company"],
      ["posting_max_positions", "Max positions per submission"],
    ];
    for (const [key, label] of fields) {
      const raw = String(formData.get(key) ?? "").trim();
      if (raw === "") continue;
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0) return { error: `${label} must be a non-negative number.` };
      const err = await upsertAndAudit("system_settings", key, n, "SYSTEM_SETTING_UPDATE");
      if (err) return { error: `Failed to save ${label}: ${err}` };
    }
  } else if (section === "social") {
    const raw = String(formData.get("floating_social_links") ?? "");
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { error: "Social links must be valid JSON. Please review the entries and try again." };
    }
    if (!Array.isArray(parsed) || parsed.length > 8) {
      return { error: "Add no more than 8 social links." };
    }

    const textFields: [Exclude<keyof FloatingSocialLink, "icon" | "enabled">, number][] = [
      ["id", 80],
      ["platform", 40],
      ["href", 2048],
      ["badgeText", 40],
      ["handle", 100],
      ["titleId", 120],
      ["titleEn", 120],
      ["descriptionId", 500],
      ["descriptionEn", 500],
      ["ctaId", 40],
      ["ctaEn", 40],
    ];
    const socialLinks: FloatingSocialLink[] = [];
    const ids = new Set<string>();
    for (const [index, item] of parsed.entries()) {
      if (typeof item !== "object" || item === null || Array.isArray(item)) {
        return { error: `Social link ${index + 1} is invalid.` };
      }
      const record = item as Record<string, unknown>;
      if (typeof record.icon !== "string" || !SOCIAL_LINK_ICONS.includes(record.icon as FloatingSocialLink["icon"])) {
        return { error: `Choose a supported logo icon for social link ${index + 1}.` };
      }
      if (typeof record.enabled !== "boolean") {
        return { error: `Set whether social link ${index + 1} should be shown.` };
      }
      const link = {} as FloatingSocialLink;
      for (const [key, maxLength] of textFields) {
        const value = record[key];
        if (typeof value !== "string" || value.length > maxLength) {
          return { error: `Check the text fields for social link ${index + 1}.` };
        }
        link[key] = value.trim();
      }
      if (!link.id || ids.has(link.id)) {
        return { error: `Each social link must have a unique identifier (link ${index + 1}).` };
      }
      ids.add(link.id);
      link.icon = record.icon as FloatingSocialLink["icon"];
      link.enabled = record.enabled;
      if (link.enabled) {
        if (!link.href) return { error: `Add a destination URL for enabled social link ${index + 1}.` };
        try {
          const url = new URL(link.href);
          if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Unsupported protocol");
        } catch {
          return { error: `Social link ${index + 1} must use a valid http(s) URL.` };
        }
      }
      socialLinks.push(link);
    }

    const err = await upsertAndAudit(
      "cms_settings",
      "floating_social_links",
      socialLinks,
      "CMS_SETTING_UPDATE"
    );
    if (err) return { error: `Failed to save floating social links: ${err}` };
  } else {
    return { error: "Unknown settings section." };
  }

  revalidatePath("/");
  revalidatePath("/admin/settings");
  revalidatePath("/admin/cms/settings");
  return { success: "Settings saved." };
}

/* ──────────────────────────────────────────────────────────────
   Notifications — ops view (spec §37)
   ────────────────────────────────────────────────────────────── */

export type NotificationResult = { error?: string; success?: string };

export async function retryNotificationAction(_: NotificationResult, formData: FormData): Promise<NotificationResult> {
  const admin = await requireAdmin("notifications");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Missing notification identifier." };

  // Reset the row back to QUEUED so the sender worker / cron will retry it.
  const { data: prev } = await supabaseAdmin.from("notifications").select("channel, recipient, template_key, status").eq("id", id).maybeSingle();
  if (!prev) return { error: "Notification not found." };
  if (prev.status === "SENT") return { error: "This notification was already sent." };

  const { error } = await supabaseAdmin
    .from("notifications")
    .update({ status: "QUEUED", error: null, sent_at: null, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: `Failed to requeue notification: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "NOTIFICATION_RETRY", entity: "notification", entity_id: id,
    previous_value: prev ?? null, new_value: { status: "QUEUED" },
  });
  revalidatePath("/admin/notifications");
  return { success: "Notification re-queued for sending." };
}

/* ──────────────────────────────────────────────────────────────
   Admin Users — spec §45 (SUPER_ADMIN only)
   ────────────────────────────────────────────────────────────── */

export type AdminUserResult = { error?: string; success?: string };

const ADMIN_ROLES = ["SUPER_ADMIN", "ADMIN", "MODERATOR", "FINANCE"];

export async function createAdminAction(_: AdminUserResult, formData: FormData): Promise<AdminUserResult> {
  const admin = await requireAdmin("admins");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("fullName") ?? "").trim();
  const role = String(formData.get("role") ?? "MODERATOR").trim().toUpperCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !email.includes("@")) return { error: "A valid email is required." };
  if (!fullName) return { error: "Full name is required." };
  if (!ADMIN_ROLES.includes(role)) return { error: "Invalid role." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };

  // Create the auth user (service-role bypasses RLS).
  const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (authError || !authUser.user) {
    const msg = authError?.message ?? "Unable to create auth user.";
    if (msg.toLowerCase().includes("already been registered")) return { error: "An account with this email already exists." };
    return { error: `Failed to create admin: ${msg}` };
  }

  const { error } = await supabaseAdmin.from("admins").insert({
    id: authUser.user.id,
    email,
    full_name: fullName,
    role,
    is_active: true,
  });
  if (error) return { error: `Failed to create admin record: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "ADMIN_CREATE", entity: "admin", entity_id: authUser.user.id,
    new_value: { email, full_name: fullName, role },
  });
  revalidatePath("/admin/admins");
  return { success: `Admin "${email}" created.` };
}

export async function updateAdminRoleAction(_: AdminUserResult, formData: FormData): Promise<AdminUserResult> {
  const admin = await requireAdmin("admins");
  const id = String(formData.get("id") ?? "").trim();
  const role = String(formData.get("role") ?? "").trim().toUpperCase();
  if (!id) return { error: "Missing admin identifier." };
  if (!ADMIN_ROLES.includes(role)) return { error: "Invalid role." };

  const { data: prev } = await supabaseAdmin.from("admins").select("email, role").eq("id", id).maybeSingle();
  if (!prev) return { error: "Admin not found." };

  const { error } = await supabaseAdmin
    .from("admins")
    .update({ role, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: `Failed to update role: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "ADMIN_ROLE_CHANGE", entity: "admin", entity_id: id,
    previous_value: { role: prev.role }, new_value: { role },
  });
  revalidatePath("/admin/admins");
  return { success: `Role for ${prev.role} updated to ${role}.` };
}

export async function toggleAdminActiveAction(_: AdminUserResult, formData: FormData): Promise<AdminUserResult> {
  const admin = await requireAdmin("admins");
  const id = String(formData.get("id") ?? "").trim();
  const active = String(formData.get("active") ?? "") === "true";
  if (!id) return { error: "Missing admin identifier." };

  const { data: prev } = await supabaseAdmin.from("admins").select("email, is_active").eq("id", id).maybeSingle();
  if (!prev) return { error: "Admin not found." };

  const { error } = await supabaseAdmin
    .from("admins")
    .update({ is_active: active, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: `Failed to update activation status: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: active ? "ADMIN_ACTIVATE" : "ADMIN_DEACTIVATE", entity: "admin", entity_id: id,
    previous_value: prev ?? null, new_value: { is_active: active },
  });
  revalidatePath("/admin/admins");
  return { success: active ? "Admin activated." : "Admin deactivated (cannot sign in)." };
}

export type AdminCreateJobResult = { error?: string; success?: string; jobId?: string; slug?: string };

/**
 * Admin-only job creation that bypasses the payment gateway (§ admin).
 * The job is inserted directly as PUBLISHED (immediately live) with no
 * payments / job_submissions rows. Authorization is enforced server-side via
 * requireAdmin("jobs") — only SUPER_ADMIN/ADMIN roles carry the "jobs"
 * capability, so a logged-out visitor or a MODERATOR/FINANCE cannot call this.
 * Content is sanitized at the server boundary (same path as the public flow),
 * and every creation is written to audit_logs attributed to the admin.
 */
export async function createAdminJobAction(
  _prev: AdminCreateJobResult,
  formData: FormData
): Promise<AdminCreateJobResult> {
  const admin = await requireAdmin("jobs");

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return { error: "Invalid form data." };
  }

  const parsed = parseJobBody(payload);
  if (parsed.errors) {
    const fields = parsed.errors.map((e) => e.field).join(", ");
    return { error: `Invalid input at: ${fields}.` };
  }

  const tax = await resolveTaxonomies(parsed.data!);
  if (tax.error) return { error: `Invalid ${tax.error.field}.` };
  const { category, categories, jobType, jobTypes, location, locations } =
    tax.resolved!;

  const d = parsed.data!;
  const pkg = await getPackageByCode(d.packageCode ?? "");
  if (!pkg) return { error: "The selected package is unavailable." };

  // Attach/create a company snapshot + FK so the job renders a full listing.
  const upsert = await upsertCompany({
    name: d.companyName,
    website: "",
    instagram: "",
    description: "",
    contactPhone: "",
  });
  if (!upsert.company) {
    return {
      error: `Could not create the company record (${upsert.error?.code ?? "UNKNOWN"}: ${upsert.error?.message ?? "unknown error"}).`,
    };
  }
  const company = upsert.company;

  const slug = await generateUniqueSlug(d.title, d.area);
  const dates = moderationDates(pkg.duration_days, pkg.featured_days);

  const { data: job, error: insertErr } = await supabaseAdmin
    .from("jobs")
    .insert({
      slug,
      status: "PUBLISHED",
      title: d.title.trim(),
      extra_titles: d.extraTitles,
      category_id: category.id,
      category_slugs: categories.map((item) => item.slug),
      type_id: jobType.id,
      type_ids: jobTypes.map((jt) => jt.id),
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
      location_id: location.id,
      location_ids: locations.map((loc) => loc.id),
      location_branches: d.branches ?? [],
      area: d.area,
      apply_whatsapp: d.applyWhatsapp,
      apply_email: d.applyEmail,
      apply_url: d.applyUrl,
      apply_web: false,
      company_id: company.id,
      company_name: d.companyName.trim(),
      // Optional images uploaded to our own `logos` / `posters` buckets.
      company_logo_url: d.companyLogoUrl ?? null,
      poster_url: d.posterUrl ?? null,
      package_id: pkg.id,
      reviewed_by: admin.id,
      reviewed_at: new Date().toISOString(),
      rejection_reason: null,
      ...dates,
    })
    .select("id, slug")
    .single();
  if (insertErr || !job) return { error: `Could not publish the job: ${insertErr?.message ?? "unknown error"}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "CREATE_JOB",
    entity: "job",
    entity_id: job.id,
    new_value: { status: "PUBLISHED", bypassed_payment: true, package: pkg.code, ...dates },
  });

  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath(`/jobs/${job.slug}`);
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin");
  revalidatePath("/admin/jobs");

  return { success: "Job created and published.", jobId: job.id, slug: job.slug };
}

export type AdminJobSaveResult = { error?: string; success?: string; slug?: string; published?: boolean };

/**
 * Save (and optionally publish) a DRAFT job from the review page
 * `/admin/jobs/[id]`. This is the "edit before publishing" step for imported
 * XLSX drafts (§30): admin-only via requireAdmin("jobs"), validated through the
 * same parseJobBody/resolveTaxonomies boundary as /admin/jobs/new, and every
 * write is audited (EDIT_JOB, or PUBLISH when the publish flag is set).
 *
 * Publishing recomputes publication_start/end + featured windows from the job's
 * package so an imported draft goes live with a full, correct window.
 */
export async function saveAdminJobAction(
  jobId: string,
  payload: Record<string, unknown>,
  publish: boolean
): Promise<AdminJobSaveResult> {
  const admin = await requireAdmin("jobs");
  const id = String(jobId ?? "").trim();
  if (!id) return { error: "Missing job identifier." };

  const { data: job, error: jobError } = await supabaseAdmin
    .from("jobs")
    .select("id, slug, status")
    .eq("id", id)
    .maybeSingle();
  if (jobError) return { error: "Unable to load this job." };
  if (!job) return { error: "Job not found." };
  if (publish && job.status !== "DRAFT") {
    return { error: "Only draft jobs can be published from the edit form." };
  }

  const parsed = parseJobBody(payload ?? {});
  if (parsed.errors) {
    return { error: `Invalid input at: ${parsed.errors.map((e) => e.field).join(", ")}.` };
  }

  const tax = await resolveTaxonomies(parsed.data!);
  if (tax.error) return { error: `Invalid ${tax.error.field}.` };
  const { category, categories, jobType, jobTypes, location, locations } =
    tax.resolved!;

  const d = parsed.data!;
  const pkg = await getPackageByCode(d.packageCode ?? "");
  if (!pkg) return { error: "The selected package is unavailable." };

  const now = new Date().toISOString();
  const dates = publish ? moderationDates(pkg.duration_days, pkg.featured_days) : null;

  const { error: updateError } = await supabaseAdmin
    .from("jobs")
    .update({
      title: d.title.trim(),
      extra_titles: d.extraTitles,
      category_slugs: categories.map((item) => item.slug),
      category_id: category.id,
      type_id: jobType.id,
      type_ids: jobTypes.map((jt) => jt.id),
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
      location_id: location.id,
      location_ids: locations.map((loc) => loc.id),
      location_branches: d.branches ?? [],
      area: d.area,
      apply_whatsapp: d.applyWhatsapp,
      apply_email: d.applyEmail,
      apply_url: d.applyUrl,
      company_name: d.companyName.trim(),
      company_logo_url: d.companyLogoUrl ?? null,
      poster_url: d.posterUrl ?? null,
      package_id: pkg.id,
      updated_at: now,
      ...(dates
        ? { status: "PUBLISHED", reviewed_by: admin.id, reviewed_at: now, rejection_reason: null, ...dates }
        : {}),
    })
    .eq("id", id);
  if (updateError) return { error: "Failed to save the job. Please try again." };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: publish ? "PUBLISH" : "EDIT_JOB",
    entity: "job",
    entity_id: id,
    previous_value: { status: job.status },
     new_value: publish
       ? { status: "PUBLISHED", package: pkg.code, via: "draft_review", ...dates }
       : { status: job.status, package: pkg.code, via: "admin_edit" },
  });

  revalidateJobPaths(job.slug);
  revalidatePath(`/admin/jobs/${id}`);
  // A job awaiting review keeps its status when it is saved (not published),
  // so the moderation queue must be re-rendered to show the corrected fields.
  if (job.status === "PENDING_REVIEW") revalidatePath("/admin");
  return {
    success: publish
      ? "Job published — it is now live on the public site."
      : job.status === "PENDING_REVIEW"
        ? "Changes saved — the job is still waiting for review."
        : "Draft saved.",
    slug: job.slug,
    published: publish,
  };
}

export interface EventPayload {
  title: string;
  organizer: string;
  category?: string;
  eventDate: string;
  /**
   * Optional last day of a multi-day event (migration 028).
   * Empty/null = single-day event. When set it must be >= `eventDate`; the same
   * rule is enforced by a DB check constraint as a second line of defence.
   */
  eventEndDate?: string | null;
  startTime?: string;
  endTime?: string;
  location: string;
  locationAddress?: string;
  /** Optional Google Maps URL (migration 024). Empty/null = no maps button. */
  mapsUrl?: string | null;
  posterUrl?: string | null;
  registrationUrl?: string | null;
  registrationInfo?: string;
  priceType?: EventPriceType;
  priceAmount?: number;
  summary?: string;
  content: string;
  status: EventStatus;
  featured?: boolean;
}

export async function saveEventAction(
  id: string | null,
  payload: EventPayload
): Promise<EventActionResult> {
  const admin = await requireAdmin("cms");
  const now = new Date().toISOString();

  const title = (payload.title || "").trim();
  const organizer = (payload.organizer || "").trim();
  const eventDate = (payload.eventDate || "").trim();
  // Optional multi-day end date (migration 028). Blank = single-day event,
  // which is exactly how every event created before the migration reads.
  const eventEndDateRaw = (payload.eventEndDate || "").trim();
  const location = (payload.location || "").trim();
  // Optional Maps link: accept http(s) URLs only; anything else is stored as
  // empty (no button) rather than a broken/harmful link.
  const mapsUrlRaw = (payload.mapsUrl || "").trim();
  const mapsUrl = /^https?:\/\//i.test(mapsUrlRaw) ? mapsUrlRaw : null;

  // The description is authored in the same rich-text editor as job listings, so
  // it is sanitized to the shared tag set and validated on *visible* characters.
  const rich = validateRichText(sanitizeRichText(payload.content ?? ""), 30, 50000);
  const content = rich.ok ? rich.html : "";
  // The summary doubles as the card excerpt / meta description — keep it plain.
  const summary = String(payload.summary ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!title) return { error: "Judul acara wajib diisi." };
  if (!organizer) return { error: "Penyelenggara acara wajib diisi." };
  if (!eventDate) return { error: "Tanggal acara wajib diisi." };
  // Only accept a syntactically valid YYYY-MM-DD; anything else is dropped so a
  // malformed value can never reach Postgres and abort the whole insert with a
  // raw driver error instead of a readable message.
  const isIsoDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
  const eventEndDate = eventEndDateRaw && isIsoDate(eventEndDateRaw) ? eventEndDateRaw : null;
  if (eventEndDateRaw && !eventEndDate) {
    return { error: "Tanggal akhir acara tidak valid." };
  }
  if (eventEndDate && eventEndDate < eventDate) {
    return { error: "Tanggal akhir acara tidak boleh lebih awal dari tanggal mulai." };
  }
  if (!location) return { error: "Lokasi acara wajib diisi." };
  if (!rich.ok) {
    return {
      error:
        rich.code === "RICH_TEXT_TOO_SHORT"
          ? "Detail acara minimal 30 karakter."
          : "Detail acara terlalu panjang (maksimal 50.000 karakter).",
    };
  }

  try {
    if (!id) {
      // Duplicate guard: the exact same title on the exact same day is treated as
      // an accidental re-submit (which used to happen when the success state was
      // easy to miss), so it is refused instead of creating a second row.
      const { data: duplicate } = await supabaseAdmin
        .from("events")
        .select("id")
        .eq("title", title)
        .eq("event_date", eventDate)
        .maybeSingle();
      if (duplicate) {
        return {
          error: `Acara "${title}" pada tanggal ${eventDate} sudah ada — kemungkinan form terkirim dua kali. Silakan cek daftar acara.`,
        };
      }

      // Create new event
      const slug = await generateEventSlug(title, eventDate);
      const baseRow = {
        title,
        slug,
        organizer,
        category: (payload.category || "Umum").trim(),
        event_date: eventDate,
        // Multi-day bound; NULL for a single-day event (migration 028).
        end_date: eventEndDate,
        start_time: (payload.startTime || "").trim(),
        end_time: (payload.endTime || "").trim(),
        location,
        location_address: (payload.locationAddress || "").trim(),
        poster_url: payload.posterUrl || null,
        registration_url: (payload.registrationUrl || "").trim() || null,
        registration_info: (payload.registrationInfo || "").trim(),
        price_type: payload.priceType || "free",
        price_amount: Number(payload.priceAmount) || 0,
        summary,
        content,
        status: payload.status || "PUBLISHED",
        featured: Boolean(payload.featured),
        created_at: now,
        updated_at: now,
      };
      // The two optional columns (`maps_url`, migration 024 and `end_date`,
      // migration 028) are added in stages so a database that has not run those
      // migrations yet can still save an event instead of failing the whole
      // form. Each retry drops one more optional column.
      let data: { id: string; slug: string } | null = null;
        let insertError: { message?: string } | null = null;
        for (const omit of ["", "maps_url", "maps_url|end_date"] as const) {
          const row: Record<string, unknown> = { ...baseRow };
          if (omit !== "maps_url") row.maps_url = mapsUrl;
          if (omit !== "maps_url|end_date") row.end_date = eventEndDate;

          const attempt = await supabaseAdmin.from("events").insert(row).select("id, slug").single();
          data = attempt.data as { id: string; slug: string } | null;
          insertError = attempt.error;
          if (!insertError) break;

          // Only retry when the failure is a missing column; a genuine
          // constraint/permission error must surface to the admin as-is.
          const msg = insertError.message || "";
          if (!/column .*\.(maps_url|end_date)|PGRST204|schema cache/i.test(msg)) break;
        }

      if (insertError || !data) {
        return { error: `Gagal menambahkan acara: ${insertError?.message || "Unknown error"}` };
      }

      await supabaseAdmin.from("audit_logs").insert({
        admin_id: admin.id,
        action: "CREATE_EVENT",
        entity: "event",
        entity_id: data.id,
        new_value: { title, slug: data.slug, status: payload.status },
      });

      revalidatePath("/");
      revalidatePath("/events");
      revalidatePath(`/events/${data.slug}`);
      revalidatePath("/admin/events");

      return {
        success: "Acara berhasil ditambahkan!",
        id: data.id,
        slug: data.slug,
      };
    } else {
      // Update existing event
      const { data: existing } = await supabaseAdmin
        .from("events")
        .select("id, slug, status")
        .eq("id", id)
        .maybeSingle();

      if (!existing) return { error: "Acara tidak ditemukan." };

      const basePatch = {
        title,
        organizer,
        category: (payload.category || "Umum").trim(),
        event_date: eventDate,
        // Multi-day bound; NULL for a single-day event (migration 028).
        end_date: eventEndDate,
        start_time: (payload.startTime || "").trim(),
        end_time: (payload.endTime || "").trim(),
        location,
        location_address: (payload.locationAddress || "").trim(),
        poster_url: payload.posterUrl || null,
        registration_url: (payload.registrationUrl || "").trim() || null,
        registration_info: (payload.registrationInfo || "").trim(),
        price_type: payload.priceType || "free",
        price_amount: Number(payload.priceAmount) || 0,
        summary,
        content,
        status: payload.status,
        featured: Boolean(payload.featured),
        updated_at: now,
      };
      // Same staged optional-column fallback as the insert path above.
      let updateError: { message: string } | null = null;
      for (const omit of ["", "maps_url", "maps_url|end_date"] as const) {
        const patch: Record<string, unknown> = { ...basePatch };
        if (omit !== "maps_url") patch.maps_url = mapsUrl;
        if (omit !== "maps_url|end_date") patch.end_date = eventEndDate;

        const attempt = await supabaseAdmin.from("events").update(patch).eq("id", id);
        updateError = attempt.error as { message: string } | null;
        if (!updateError) break;

        const msg = updateError.message || "";
        if (!/column .*\.(maps_url|end_date)|PGRST204|schema cache/i.test(msg)) break;
      }

      if (updateError) {
        return { error: `Gagal memperbarui acara: ${updateError.message}` };
      }

      await supabaseAdmin.from("audit_logs").insert({
        admin_id: admin.id,
        action: "EDIT_EVENT",
        entity: "event",
        entity_id: id,
        previous_value: { status: existing.status },
        new_value: { title, status: payload.status },
      });

      revalidatePath("/");
      revalidatePath("/events");
      revalidatePath(`/events/${existing.slug}`);
      revalidatePath("/admin/events");
      revalidatePath(`/admin/events/${id}`);

      return {
        success: "Perubahan acara berhasil disimpan!",
        id,
        slug: existing.slug,
      };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan acara.";
    return { error: msg };
  }
}

export async function deleteEventAction(id: string): Promise<EventActionResult> {
  const admin = await requireAdmin("cms");

  const { data: existing } = await supabaseAdmin
    .from("events")
    .select("id, title, slug")
    .eq("id", id)
    .maybeSingle();

  if (!existing) return { error: "Acara tidak ditemukan." };

  const { error } = await supabaseAdmin.from("events").delete().eq("id", id);
  if (error) return { error: `Gagal menghapus acara: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "DELETE_EVENT",
    entity: "event",
    entity_id: id,
    previous_value: { title: existing.title, slug: existing.slug },
  });

  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath(`/events/${existing.slug}`);
  revalidatePath("/admin/events");

  return { success: "Acara berhasil dihapus." };
}

export async function toggleEventStatusAction(
  id: string,
  newStatus: EventStatus
): Promise<EventActionResult> {
  const admin = await requireAdmin("cms");
  const now = new Date().toISOString();

  const { data: existing } = await supabaseAdmin
    .from("events")
    .select("id, title, slug, status")
    .eq("id", id)
    .maybeSingle();

  if (!existing) return { error: "Acara tidak ditemukan." };

  const { error } = await supabaseAdmin
    .from("events")
    .update({ status: newStatus, updated_at: now })
    .eq("id", id);

  if (error) return { error: `Gagal mengubah status: ${error.message}` };

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "EDIT_EVENT",
    entity: "event",
    entity_id: id,
    previous_value: { status: existing.status },
    new_value: { status: newStatus },
  });

  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath(`/events/${existing.slug}`);
  revalidatePath("/admin/events");

  return { success: `Status acara diubah menjadi ${newStatus}.` };
}
