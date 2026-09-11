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
 * Send the job management-link email for a job (once per management token —
 * the submission-creation trigger fires first; the payment-settled trigger
 * then finds the existing SENT row and skips, or retries a FAILED row).
 * Never throws — callers invoke it fire-and-safe.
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
      const payload = row.payload as ManageLinkPayload;
      const rendered = await renderManageLinkEmail(payload);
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