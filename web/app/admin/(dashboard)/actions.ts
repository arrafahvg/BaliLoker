"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getAdmin } from "@/lib/admin-auth";
import { requireAdmin } from "@/lib/admin-auth";
import { requestRefundForPayment } from "@/lib/payment/webhook";
import { flagJob, resolveFlag } from "@/lib/risk";
import { revalidatePath } from "next/cache";

export type ModerationResult = { error?: string; success?: string };
export type JobManagementResult = { error?: string; success?: string };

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

  const { data, error } = await supabaseAdmin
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

export async function extendJobExpiration(_: JobManagementResult, formData: FormData): Promise<JobManagementResult> {
  const admin = await requireAdmin("jobs");
  const jobId = String(formData.get("jobId") ?? "").trim();
  const days = parseInt(String(formData.get("days") ?? "30"), 10);
  if (!jobId) return { error: "Missing job identifier." };
  if (isNaN(days) || days <= 0) return { error: "Invalid number of days." };

  const { data: job, error: jobError } = await supabaseAdmin
    .from("jobs")
    .select("id, status, publication_end, featured_end")
    .eq("id", jobId)
    .eq("status", "PUBLISHED")
    .maybeSingle();
  if (jobError) return { error: "Unable to load this job." };
  if (!job) return { error: "Only published jobs can be extended." };

  const currentEnd = job.publication_end ? new Date(job.publication_end) : new Date();
  const newEnd = new Date(currentEnd);
  newEnd.setUTCDate(newEnd.getUTCDate() + days);

  let newFeaturedEnd = job.featured_end;
  if (job.featured_end) {
    const currentFeaturedEnd = new Date(job.featured_end);
    if (currentFeaturedEnd > new Date()) {
      const extendedFeatured = new Date(currentFeaturedEnd);
      extendedFeatured.setUTCDate(extendedFeatured.getUTCDate() + days);
      newFeaturedEnd = extendedFeatured.toISOString();
    }
  }

  const { error: updateError } = await supabaseAdmin
    .from("jobs")
    .update({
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
    previous_value: { publication_end: job.publication_end, featured_end: job.featured_end },
    new_value: { publication_end: newEnd.toISOString(), featured_end: newFeaturedEnd },
  });
  revalidatePath("/");
  revalidatePath("/jobs");
  revalidatePath("/admin/jobs");
  return { success: `Job extended by ${days} days.` };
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
