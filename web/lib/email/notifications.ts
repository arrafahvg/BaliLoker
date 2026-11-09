import "server-only";
import { headers } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail, isEmailConfigured } from "@/lib/email/resend";
import { buildEmail, type TemplateVars } from "@/lib/email/templates";

/**
 * Notification pipeline (spec §37, §63; BUILD_TRACKER design notes 2026-09-08):
 * 1. enqueue a `notifications` row (status QUEUED),
 * 2. send inline via Resend right after enqueueing,
 * 3. mark SENT / FAILED (+error).
 * The admin /admin/notifications viewer + retry action already exist; retried
 * rows (status QUEUED) are picked up by `processQueuedNotifications()` from
 * the maintenance cron.
 */

const MANAGE_LINK_KEY = "job_manage_link";
const JOB_REJECTED_KEY = "job_rejected";
const JOB_CHANGES_KEY = "job_changes_requested";
const JOB_MODERATION_NOTIFY_KEY = "job_moderation_notify";
export const DEFAULT_MODERATION_NOTIFICATION_EMAIL = "admin@bali-kerja.com";

export type ManageLinkSendStatus = "SENT" | "FAILED" | "SKIPPED" | "QUEUED";

export interface ManageLinkSendResult {
  status: ManageLinkSendStatus;
  notificationId?: string;
  error?: string;
}

/** Site origin: NEXT_PUBLIC_SITE_URL, else derived from request headers. */
async function getSiteOrigin(): Promise<string | null> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (configured) return configured;
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (!host) return null;
    const proto = h.get("x-forwarded-proto") ?? "https";
    return `${proto}://${host}`;
  } catch {
    return null;
  }
}

interface ManageLinkPayload {
  management_token: string;
  job_title: string;
  manage_url: string;
  contact_name: string;
}

interface ModerationNotificationPayload {
  job_id: string;
  job_title: string;
  company_name: string;
  job_location: string;
  moderation_url: string;
}

/** Render the moderation-notification email from its payload vars. */
function renderModerationNotificationEmail(payload: ModerationNotificationPayload) {
  const vars: TemplateVars = {
    job_title: payload.job_title,
    company_name: payload.company_name || "—",
    job_location: payload.job_location || "—",
    moderation_url: payload.moderation_url,
    site_name: "BaliKerja",
  };
  return buildEmail(JOB_MODERATION_NOTIFY_KEY, "id", vars);
}

/** Render the manage-link email from its payload vars. */
function renderManageLinkEmail(payload: ManageLinkPayload) {
  const vars: TemplateVars = {
    job_title: payload.job_title,
    manage_url: payload.manage_url,
    contact_name: payload.contact_name || "Pemberi Kerja",
    site_name: "BaliKerja",
  };
  return buildEmail(MANAGE_LINK_KEY, "id", vars);
}

async function markFailed(id: string, error: string): Promise<void> {
  await supabaseAdmin
    .from("notifications")
    .update({ status: "FAILED", error: error.slice(0, 500) })
    .eq("id", id);
}

/**
 * Send the job management-link email for a job (once per management token).
 * This is the ONLY manage-link trigger and fires from the PAYMENT_PAID webhook,
 * so a non-paying employer never receives it. Dedupe guards idempotency;
 * FAILED rows are requeued with a fresh payload. Never throws.
 */
export async function sendManageLinkEmail(jobId: string): Promise<ManageLinkSendResult> {
  try {
    const { data: job } = await supabaseAdmin
      .from("jobs")
      .select("id, title, management_token")
      .eq("id", jobId)
      .maybeSingle();
    if (!job) return { status: "SKIPPED", error: "JOB_NOT_FOUND" };

    const { data: submission } = await supabaseAdmin
      .from("job_submissions")
      .select("contact_email, contact_name")
      .eq("job_id", jobId)
      .maybeSingle();
    if (!submission?.contact_email) return { status: "SKIPPED", error: "NO_CONTACT_EMAIL" };

    const recipient = submission.contact_email;
    const token = job.management_token;

    // Dedupe: one manage-link email per token (never include the link twice).
    const { data: existing } = await supabaseAdmin
      .from("notifications")
      .select("id, status")
      .eq("template_key", MANAGE_LINK_KEY)
      .eq("recipient", recipient)
      .eq("payload->>management_token", token)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing?.status === "SENT") {
      return { status: "SKIPPED", notificationId: existing.id, error: "ALREADY_SENT" };
    }

    const origin = await getSiteOrigin();
    if (!origin) return { status: "FAILED", error: "SITE_ORIGIN_UNRESOLVED" };

    const payload: ManageLinkPayload = {
      management_token: token,
      job_title: job.title,
      manage_url: `${origin}/manage/job/${token}`,
      contact_name: submission.contact_name || "",
    };

    let rowId: string;
    if (existing?.id) {
      rowId = existing.id;
      // FAILED row from a previous attempt — requeue it with a fresh payload.
      await supabaseAdmin
        .from("notifications")
        .update({ status: "QUEUED", error: null, sent_at: null, payload })
        .eq("id", rowId);
    } else {
      const { data: inserted, error: insertError } = await supabaseAdmin
        .from("notifications")
        .insert({
          channel: "email",
          recipient,
          template_key: MANAGE_LINK_KEY,
          payload,
          status: "QUEUED",
        })
        .select("id")
        .single();
      if (insertError || !inserted) {
        return { status: "FAILED", error: `ENQUEUE_FAILED: ${insertError?.message ?? "unknown"}` };
      }
      rowId = inserted.id;
    }

    if (!isEmailConfigured()) {
      await markFailed(rowId, "EMAIL_NOT_CONFIGURED");
      return { status: "FAILED", notificationId: rowId, error: "EMAIL_NOT_CONFIGURED" };
    }

    const rendered = await renderManageLinkEmail(payload);
    const result = await sendEmail({ to: recipient, subject: rendered.subject, html: rendered.html, text: rendered.text });

    if (result.sent) {
      await supabaseAdmin
        .from("notifications")
        .update({ status: "SENT", sent_at: new Date().toISOString(), error: null, payload: { ...payload, subject: rendered.subject } })
        .eq("id", rowId);
      return { status: "SENT", notificationId: rowId };
    }

    await markFailed(rowId, result.error);
    return { status: "FAILED", notificationId: rowId, error: result.error };
  } catch (err) {
    const error = err instanceof Error ? err.message : "UNKNOWN_ERROR";
    console.error("MANAGE_LINK_EMAIL_FAILED:", error);
    return { status: "FAILED", error };
  }
}

/* ── Job moderation notification (§37) ────────────────────────────────────── */

export type ModerationNotifySendStatus = "SENT" | "FAILED" | "SKIPPED" | "QUEUED";

export interface ModerationNotifySendResult {
  status: ModerationNotifySendStatus;
  notificationId?: string;
  error?: string;
}

async function getModerationNotificationRecipients(): Promise<string[]> {
  const { data: setting, error: settingError } = await supabaseAdmin
    .from("system_settings")
    .select("value")
    .eq("key", "moderation_notification_email")
    .maybeSingle();
  if (settingError) throw new Error(`MODERATION_NOTIFY_SETTING_FAILED: ${settingError.message}`);

  const configured = String(setting?.value ?? "").trim();
  if (configured && configured.toLowerCase() !== DEFAULT_MODERATION_NOTIFICATION_EMAIL) {
    return [configured];
  }

  const { data: admins, error: adminsError } = await supabaseAdmin
    .from("admins")
    .select("email")
    .eq("is_active", true);
  if (adminsError) throw new Error(`MODERATION_NOTIFY_ADMINS_FAILED: ${adminsError.message}`);

  const recipients = [...new Set(
    (admins ?? [])
      .map((admin) => admin.email.trim())
      .filter((email) => email.length > 0),
  )];
  return recipients.length ? recipients : [DEFAULT_MODERATION_NOTIFICATION_EMAIL];
}

/**
 * Notify the admin (admin@bali-kerja.com) that a paid job-post payment has
 * settled and the job entered the moderation queue (PENDING_REVIEW).
 * Includes a direct link to /admin/moderation so the admin can approve it right away.
 *
 * Deduped: one moderation-notify email per job. Never throws.
 */
export async function sendModerationNotificationEmail(
  jobId: string,
): Promise<ModerationNotifySendResult> {
  try {
    const { data: job } = await supabaseAdmin
      .from("jobs")
      .select("id, title, company_name")
      .eq("id", jobId)
      .maybeSingle();
    if (!job) return { status: "SKIPPED", error: "JOB_NOT_FOUND" };

    const { data: submission } = await supabaseAdmin
      .from("job_submissions")
      .select("contact_name, area")
      .eq("job_id", jobId)
      .maybeSingle();
    if (!submission) {
      // No submission row → do NOT bail; fall back to the default admin
      // address so the moderator-notify alert is never silently dropped.
      console.warn("MODERATION_NOTIFY_NO_SUBMISSION:", { jobId });
    }

    const recipients = await getModerationNotificationRecipients();
    const origin = await getSiteOrigin();
    const moderationUrl = origin ? "" + origin + "/admin/moderation" : "";

    const payload: ModerationNotificationPayload = {
      job_id: jobId,
      job_title: job.title,
      company_name: job.company_name || "—",
      job_location: submission?.area || "—",
      moderation_url: moderationUrl,
    };

    if (!origin) {
      console.warn("MODERATION_NOTIFY_NO_ORIGIN:", { jobId, recipients });
      // Proceed to send anyway — admin still gets notified even if the
      // moderation link can't be resolved to an absolute URL.
    }

    const rendered = await renderModerationNotificationEmail(payload);
    const outcomes = await Promise.all(recipients.map(async (recipient) => {
      const { data: existing, error: existingError } = await supabaseAdmin
        .from("notifications")
        .select("id, status")
        .eq("template_key", JOB_MODERATION_NOTIFY_KEY)
        .eq("recipient", recipient)
        .eq("payload->>job_id", jobId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existingError) throw new Error(`MODERATION_NOTIFY_DEDUPE_FAILED: ${existingError.message}`);

      if (existing?.status === "SENT") {
        return { status: "SKIPPED" as const, notificationId: existing.id, error: "ALREADY_SENT" };
      }

      let rowId: string;
      if (existing?.id) {
        rowId = existing.id;
        const { error } = await supabaseAdmin
          .from("notifications")
          .update({ status: "QUEUED", error: null, sent_at: null, payload })
          .eq("id", rowId);
        if (error) throw new Error(`MODERATION_NOTIFY_REQUEUE_FAILED: ${error.message}`);
      } else {
        const { data: inserted, error } = await supabaseAdmin
          .from("notifications")
          .insert({
            channel: "email",
            recipient,
            template_key: JOB_MODERATION_NOTIFY_KEY,
            payload,
            status: "QUEUED",
          })
          .select("id")
          .single();
        if (error || !inserted) {
          throw new Error(`ENQUEUE_FAILED: ${error?.message ?? "unknown"}`);
        }
        rowId = inserted.id;
      }

      if (!isEmailConfigured()) {
        await markFailed(rowId, "EMAIL_NOT_CONFIGURED");
        console.error("MODERATION_NOTIFY_NOT_CONFIGURED:", { jobId, rowId, recipient });
        return { status: "FAILED" as const, notificationId: rowId, error: "EMAIL_NOT_CONFIGURED" };
      }

      const result = await sendEmail({
        to: recipient,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });

      if (result.sent) {
        const { error } = await supabaseAdmin
          .from("notifications")
          .update({
            status: "SENT",
            sent_at: new Date().toISOString(),
            error: null,
            payload: { ...payload, subject: rendered.subject },
          })
          .eq("id", rowId);
        if (error) throw new Error(`MODERATION_NOTIFY_MARK_SENT_FAILED: ${error.message}`);
        return { status: "SENT" as const, notificationId: rowId };
      }

      await markFailed(rowId, result.error);
      console.error("MODERATION_NOTIFY_SEND_FAILED:", { jobId, rowId, recipient, error: result.error });
      return { status: "FAILED" as const, notificationId: rowId, error: result.error };
    }));

    const failed = outcomes.find((outcome) => outcome.status === "FAILED");
    if (failed) return failed;
    const sent = outcomes.find((outcome) => outcome.status === "SENT");
    if (sent) return sent;
    return outcomes[0] ?? { status: "FAILED", error: "NO_NOTIFICATION_RECIPIENTS" };
  } catch (err) {
    const error = err instanceof Error ? err.message : "UNKNOWN_ERROR";
    console.error("MODERATION_NOTIFY_EMAIL_FAILED:", { jobId, error });
    return { status: "FAILED", error };
  }
}
/* ── CV export ready (§6, §37) ────────────────────────────────────────────── */

const CV_EXPORT_KEY = "cv_export_ready";

interface CvExportPayload {
  cv_token: string;
  cv_url: string;
  access_until: string;
}

/** "18 Okt 2026"-style label for the paid access window in the email. */
function formatAccessUntil(iso: string | null): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  try {
    return new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
}

function renderCvExportReadyEmail(payload: CvExportPayload) {
  return buildEmail(CV_EXPORT_KEY, "id", {
    cv_url: payload.cv_url,
    site_name: "BaliKerja",
    access_until: payload.access_until,
  });
}

/**
 * Emails the CV owner their private link once the purchase settles — whether it
 * was paid through Midtrans or settled internally as a free/100%-discount order
 * (§6). The link IS the account, so this is how a buyer keeps access.
 *
 * Skipped silently when the buyer left no email address. Deduped per CV token;
 * never throws.
 */
export async function sendCvExportReadyEmail(cvDocumentId: string): Promise<ManageLinkSendResult> {
  try {
    const { data: doc } = await supabaseAdmin
      .from("cv_documents")
      .select("id, private_token, contact_email, access_expires_at")
      .eq("id", cvDocumentId)
      .maybeSingle();
    if (!doc) return { status: "SKIPPED", error: "CV_NOT_FOUND" };
    if (!doc.contact_email) return { status: "SKIPPED", error: "NO_CONTACT_EMAIL" };

    const recipient = String(doc.contact_email);
    const token = String(doc.private_token);

    // Dedupe: one "CV ready" email per CV (a re-settle must not re-send it).
    const { data: existing } = await supabaseAdmin
      .from("notifications")
      .select("id, status")
      .eq("template_key", CV_EXPORT_KEY)
      .eq("recipient", recipient)
      .eq("payload->>cv_token", token)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existing?.status === "SENT") {
      return { status: "SKIPPED", notificationId: existing.id, error: "ALREADY_SENT" };
    }

    const origin = await getSiteOrigin();
    if (!origin) return { status: "FAILED", error: "SITE_ORIGIN_UNRESOLVED" };

    const payload: CvExportPayload = {
      cv_token: token,
      cv_url: `${origin}/cv/${token}`,
      access_until: formatAccessUntil(doc.access_expires_at ? String(doc.access_expires_at) : null),
    };

    let rowId: string;
    if (existing?.id) {
      rowId = existing.id;
      await supabaseAdmin
        .from("notifications")
        .update({ status: "QUEUED", error: null, sent_at: null, payload })
        .eq("id", rowId);
    } else {
      const { data: inserted, error: insertError } = await supabaseAdmin
        .from("notifications")
        .insert({ channel: "email", recipient, template_key: CV_EXPORT_KEY, payload, status: "QUEUED" })
        .select("id")
        .single();
      if (insertError || !inserted) {
        return { status: "FAILED", error: `ENQUEUE_FAILED: ${insertError?.message ?? "unknown"}` };
      }
      rowId = inserted.id;
    }

    if (!isEmailConfigured()) {
      await markFailed(rowId, "EMAIL_NOT_CONFIGURED");
      return { status: "FAILED", notificationId: rowId, error: "EMAIL_NOT_CONFIGURED" };
    }

    const rendered = await renderCvExportReadyEmail(payload);
    const result = await sendEmail({
      to: recipient,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
    if (result.sent) {
      await supabaseAdmin
        .from("notifications")
        .update({
          status: "SENT",
          sent_at: new Date().toISOString(),
          error: null,
          payload: { ...payload, subject: rendered.subject },
        })
        .eq("id", rowId);
      return { status: "SENT", notificationId: rowId };
    }

    await markFailed(rowId, result.error);
    return { status: "FAILED", notificationId: rowId, error: result.error };
  } catch (err) {
    const error = err instanceof Error ? err.message : "UNKNOWN_ERROR";
    console.error("CV_EXPORT_EMAIL_FAILED:", error);
    return { status: "FAILED", error };
  }
}

/* ── Job-rejected notice (§6/§9/§78) ──────────────────────────────────────── */

export type JobRejectedSendResult = { status: "SENT" | "FAILED" | "SKIPPED" | "QUEUED"; notificationId?: string; error?: string };

interface JobRejectedPayload {
  job_id: string;
  job_title: string;
  rejection_reason: string;
  contact_name: string;
}

/** Render the job-rejected email from its payload vars. */
function renderJobRejectedEmail(payload: JobRejectedPayload) {
  const vars: TemplateVars = {
    job_title: payload.job_title,
    rejection_reason: payload.rejection_reason || "",
    contact_name: payload.contact_name || "Pemberi Kerja",
    site_name: "BaliKerja",
  };
  return buildEmail(JOB_REJECTED_KEY, "id", vars);
}

/**
 * Notify the employer that their job was rejected (moderation) and that the
 * payment is being refunded (immediately or within 2×24h). One notice per job.
 * Never throws — callers invoke it fire-and-safe.
 */
export async function sendJobRejectedEmail(jobId: string): Promise<JobRejectedSendResult> {
  try {
    const { data: job } = await supabaseAdmin
      .from("jobs")
      .select("id, title, rejection_reason")
      .eq("id", jobId)
      .maybeSingle();
    if (!job) return { status: "SKIPPED", error: "JOB_NOT_FOUND" };

    const { data: submission } = await supabaseAdmin
      .from("job_submissions")
      .select("contact_email, contact_name")
      .eq("job_id", jobId)
      .maybeSingle();
    if (!submission?.contact_email) return { status: "SKIPPED", error: "NO_CONTACT_EMAIL" };

    const recipient = submission.contact_email;
    const payload: JobRejectedPayload = {
      job_id: jobId,
      job_title: job.title,
      rejection_reason: job.rejection_reason || "",
      contact_name: submission.contact_name || "",
    };

    // Dedupe: one rejected-notice email per job.
    const { data: existing } = await supabaseAdmin
      .from("notifications")
      .select("id, status")
      .eq("template_key", JOB_REJECTED_KEY)
      .eq("recipient", recipient)
      .eq("payload->>job_id", jobId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing?.status === "SENT") {
      return { status: "SKIPPED", notificationId: existing.id, error: "ALREADY_SENT" };
    }

    let rowId: string;
    if (existing?.id) {
      rowId = existing.id;
      // FAILED row from a previous attempt — requeue it with a fresh payload.
      await supabaseAdmin
        .from("notifications")
        .update({ status: "QUEUED", error: null, sent_at: null, payload })
        .eq("id", rowId);
    } else {
      const { data: inserted, error: insertError } = await supabaseAdmin
        .from("notifications")
        .insert({
          channel: "email",
          recipient,
          template_key: JOB_REJECTED_KEY,
          payload,
          status: "QUEUED",
        })
        .select("id")
        .single();
      if (insertError || !inserted) {
        return { status: "FAILED", error: `ENQUEUE_FAILED: ${insertError?.message ?? "unknown"}` };
      }
      rowId = inserted.id;
    }

    if (!isEmailConfigured()) {
      await markFailed(rowId, "EMAIL_NOT_CONFIGURED");
      return { status: "FAILED", notificationId: rowId, error: "EMAIL_NOT_CONFIGURED" };
    }

    const rendered = await renderJobRejectedEmail(payload);
    const result = await sendEmail({ to: recipient, subject: rendered.subject, html: rendered.html, text: rendered.text });

    if (result.sent) {
      await supabaseAdmin
        .from("notifications")
        .update({ status: "SENT", sent_at: new Date().toISOString(), error: null, payload: { ...payload, subject: rendered.subject } })
        .eq("id", rowId);
      return { status: "SENT", notificationId: rowId };
    }

    await markFailed(rowId, result.error);
    return { status: "FAILED", notificationId: rowId, error: result.error };
  } catch (err) {
    const error = err instanceof Error ? err.message : "UNKNOWN_ERROR";
    console.error("JOB_REJECTED_EMAIL_FAILED:", error);
    return { status: "FAILED", error };
  }
}

/* ── Changes-requested notice (§14/§29) ──────────────────────────────────── */

export type ChangesRequestedSendResult = { status: "SENT" | "FAILED" | "SKIPPED" | "QUEUED"; notificationId?: string; error?: string };

interface ChangesRequestedPayload {
  job_id: string;
  job_title: string;
  requester_note: string;
  management_token: string;
  contact_name: string;
}

/** Render the changes-requested email from its payload vars. */
function renderChangesRequestedEmail(payload: ChangesRequestedPayload) {
  const vars: TemplateVars = {
    job_title: payload.job_title,
    requester_note: payload.requester_note || "",
    manage_url: `${process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? ""}/manage/job/${payload.management_token}`,
    contact_name: payload.contact_name || "Pemberi Kerja",
    site_name: "BaliKerja",
  };
  return buildEmail(JOB_CHANGES_KEY, "id", vars);
}

/**
 * Notify the employer that an admin requested changes on their pending job,
 * with the management link to edit and resubmit. One notice per request.
 * Never throws — callers invoke it fire-and-safe.
 */
export async function sendJobChangesRequestedEmail(jobId: string, note: string): Promise<ChangesRequestedSendResult> {
  try {
    const { data: job } = await supabaseAdmin
      .from("jobs")
      .select("id, title, management_token")
      .eq("id", jobId)
      .maybeSingle();
    if (!job) return { status: "SKIPPED", error: "JOB_NOT_FOUND" };

    const { data: submission } = await supabaseAdmin
      .from("job_submissions")
      .select("contact_email, contact_name")
      .eq("job_id", jobId)
      .maybeSingle();
    if (!submission?.contact_email) return { status: "SKIPPED", error: "NO_CONTACT_EMAIL" };

    const recipient = submission.contact_email;
    const payload: ChangesRequestedPayload = {
      job_id: jobId,
      job_title: job.title,
      requester_note: note || "",
      management_token: job.management_token,
      contact_name: submission.contact_name || "",
    };

    // Dedupe: one changes-requested notice per job.
    const { data: existing } = await supabaseAdmin
      .from("notifications")
      .select("id, status")
      .eq("template_key", JOB_CHANGES_KEY)
      .eq("recipient", recipient)
      .eq("payload->>job_id", jobId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing?.status === "SENT") {
      return { status: "SKIPPED", notificationId: existing.id, error: "ALREADY_SENT" };
    }

    let rowId: string;
    if (existing?.id) {
      rowId = existing.id;
      await supabaseAdmin
        .from("notifications")
        .update({ status: "QUEUED", error: null, sent_at: null, payload })
        .eq("id", rowId);
    } else {
      const { data: inserted, error: insertError } = await supabaseAdmin
        .from("notifications")
        .insert({
          channel: "email",
          recipient,
          template_key: JOB_CHANGES_KEY,
          payload,
          status: "QUEUED",
        })
        .select("id")
        .single();
      if (insertError || !inserted) {
        return { status: "FAILED", error: `ENQUEUE_FAILED: ${insertError?.message ?? "unknown"}` };
      }
      rowId = inserted.id;
    }

    if (!isEmailConfigured()) {
      await markFailed(rowId, "EMAIL_NOT_CONFIGURED");
      return { status: "FAILED", notificationId: rowId, error: "EMAIL_NOT_CONFIGURED" };
    }

    const rendered = await renderChangesRequestedEmail(payload);
    const result = await sendEmail({ to: recipient, subject: rendered.subject, html: rendered.html, text: rendered.text });

    if (result.sent) {
      await supabaseAdmin
        .from("notifications")
        .update({ status: "SENT", sent_at: new Date().toISOString(), error: null, payload: { ...payload, subject: rendered.subject } })
        .eq("id", rowId);
      return { status: "SENT", notificationId: rowId };
    }

    await markFailed(rowId, result.error);
    return { status: "FAILED", notificationId: rowId, error: result.error };
  } catch (err) {
    const error = err instanceof Error ? err.message : "UNKNOWN_ERROR";
    console.error("CHANGES_REQUESTED_EMAIL_FAILED:", error);
    return { status: "FAILED", error };
  }
}

export interface QueuedNotificationsResult {
  processed: number;
  sent: number;
  failed: number;
}

/**
 * Cron worker: sends all QUEUED email notifications (fresh enqueues that could
 * not be sent inline, and admin-retried rows). Payload holds every template
 * variable, so no re-derivation from jobs is needed.
 */
export async function processQueuedNotifications(limit = 20): Promise<QueuedNotificationsResult> {
  const { data: rows, error } = await supabaseAdmin
    .from("notifications")
    .select("id, recipient, template_key, payload")
    .eq("channel", "email")
    .eq("status", "QUEUED")
    .order("created_at", { ascending: true })
    .limit(limit);

  const result: QueuedNotificationsResult = { processed: 0, sent: 0, failed: 0 };
  if (error || !rows?.length) return result;

  for (const row of rows) {
    result.processed += 1;
    if (!isEmailConfigured()) {
      await markFailed(row.id, "EMAIL_NOT_CONFIGURED");
      result.failed += 1;
      continue;
    }
    try {
      const payload = row.payload as Record<string, string>;
      let rendered: Awaited<ReturnType<typeof renderManageLinkEmail>>;
      if (row.template_key === MANAGE_LINK_KEY) {
        rendered = await renderManageLinkEmail(payload as unknown as ManageLinkPayload);
      } else if (row.template_key === JOB_REJECTED_KEY) {
        rendered = await renderJobRejectedEmail(payload as unknown as JobRejectedPayload);
      } else if (row.template_key === JOB_CHANGES_KEY) {
        rendered = await renderChangesRequestedEmail(payload as unknown as ChangesRequestedPayload);
      } else if (row.template_key === CV_EXPORT_KEY) {
        rendered = await renderCvExportReadyEmail(payload as unknown as CvExportPayload);
      } else if (row.template_key === JOB_MODERATION_NOTIFY_KEY) {
        rendered = await renderModerationNotificationEmail(payload as unknown as ModerationNotificationPayload);
      } else {
        await markFailed(row.id, `UNKNOWN_TEMPLATE_KEY:${row.template_key}`);
        result.failed += 1;
        continue;
      }
      const send = await sendEmail({ to: row.recipient, subject: rendered.subject, html: rendered.html, text: rendered.text });
      if (send.sent) {
        await supabaseAdmin
          .from("notifications")
          .update({ status: "SENT", sent_at: new Date().toISOString(), error: null, payload: { ...payload, subject: rendered.subject } })
          .eq("id", row.id);
        result.sent += 1;
      } else {
        await markFailed(row.id, send.error);
        result.failed += 1;
      }
    } catch (err) {
      await markFailed(row.id, err instanceof Error ? err.message : "UNKNOWN_ERROR");
      result.failed += 1;
    }
  }
  return result;
}