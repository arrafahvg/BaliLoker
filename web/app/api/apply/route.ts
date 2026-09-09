import { NextResponse, type NextRequest } from "next/server";
import { headers } from "next/headers";
import { verifyTurnstile } from "@/lib/turnstile";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * POST /api/apply — job seeker applies through the site with a CV upload.
 * Body: FormData { slug, fullName, email, phone, note, cv: File, turnstileToken }
 * The job must be PUBLISHED and have `apply_web` enabled.
 */

// 20 applications per IP per hour.
const hits = new Map<string, { count: number; resetAt: number }>();
const MAX_PER_WINDOW = 20;
const WINDOW_MS = 60 * 60 * 1000;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const e = hits.get(ip);
  if (!e || e.resetAt < now) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  e.count += 1;
  return e.count > MAX_PER_WINDOW;
}

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

const CV_MIME = new Map<string, string>([
  ["application/pdf", "pdf"],
  ["application/msword", "doc"],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx"],
]);
const CV_MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bad("INVALID_FORM");
  }

  const rawToken = String(form.get("turnstileToken") ?? "").trim();
  if (!rawToken) return bad("INVALID_TURNSTILE_TOKEN", 400);
  const turnstileOk = await verifyTurnstile(rawToken, ip);
  if (!turnstileOk) return bad("TURNSTILE_FAILED", 403);

  if (rateLimited(ip)) return bad("RATE_LIMITED", 429);

  const slug = String(form.get("slug") ?? "").trim();
  const fullName = String(form.get("fullName") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const phone = String(form.get("phone") ?? "").replace(/[^0-9+]/g, "");
  const note = String(form.get("note") ?? "").trim().slice(0, 1000);
  const cv = form.get("cv");

  if (!slug) return bad("JOB_REQUIRED");
  if (fullName.length < 2 || fullName.length > 120) return bad("NAME_INVALID");
  // Email and WhatsApp are each optional, but at least ONE contact is required.
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad("CONTACT_EMAIL_INVALID");
  if (phone && phone.replace(/\D/g, "").length < 9) return bad("PHONE_INVALID");
  if (!email && !phone) return bad("CONTACT_REQUIRED");
  if (!(cv instanceof File) || cv.size === 0) return bad("CV_REQUIRED");
  if (cv.size > CV_MAX_BYTES) return bad("CV_TOO_LARGE");
  const ext = CV_MIME.get(cv.type);
  if (!ext) return bad("CV_TYPE_INVALID");

  // Resolve the job — must be live and accepting on-site applications.
  const { data: job, error: jobError } = await supabaseAdmin
    .from("jobs")
    .select("id")
    .eq("slug", slug)
    .eq("status", "PUBLISHED")
    .eq("apply_web", true)
    .maybeSingle();
  if (jobError || !job) return bad("JOB_NOT_ACCEPTING", 422);

  // Store CV in the private bucket (server-side, service role bypasses RLS).
  const filename = `${crypto.randomUUID()}.${ext}`;
  const cvPath = `${job.id}/${filename}`;
  const { error: uploadError } = await supabaseAdmin.storage.from("cvs").upload(cvPath, cv, {
    contentType: cv.type,
    cacheControl: "31536000",
  });
  if (uploadError) return bad(`CV_UPLOAD_FAILED: ${uploadError.message}`, 500);

  const { error: insertError } = await supabaseAdmin.from("job_seeker_applications").insert({
    job_id: job.id,
    full_name: fullName,
    email: email || null,
    phone: phone || null,
    note,
    cv_path: cvPath,
    cv_name: cv instanceof File && cv.name ? cv.name.slice(0, 120) : `cv.${ext}`,
  });
  if (insertError) {
    await supabaseAdmin.storage.from("cvs").remove([cvPath]).catch(() => {});
    return bad("APPLICATION_FAILED", 500);
  }

  return NextResponse.json({ ok: true });
}
