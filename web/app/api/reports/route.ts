import { NextResponse, type NextRequest } from "next/server";
import { headers } from "next/headers";
import { verifyTurnstile } from "@/lib/turnstile";
import { canonicalReason, createJobReport } from "@/lib/repositories/reports";

/**
 * POST /api/reports — visitor job report (spec §24).
 * Persists into `job_reports` (service-role)with bot protection (§25)
 * and IP rate limiting; duplicate OPEN reports for the same job+reason are
 * coalesced instead of stacked.
 */

// Simple in-memory rate limit (§25): 5 reports per IP per hour.
// Multi-instance deployments should move this to Supabase/Upstash.
const hits = new Map<string, { count: number; resetAt: number }>();
const MAX_PER_WINDOW =  5;
const WINDOW_MS =  60 * 60 * 1000;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const e = hits.get(ip);
  if (!e || e.resetAt < now) {
    hits.set(ip, { count:  1, resetAt: now + WINDOW_MS });
    return false;
  }
  e.count += 1;
  return e.count > MAX_PER_WINDOW;
}

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return bad("INVALID_JSON");
  }

  // --- Bot protection (§25) --------------------------------------------------
  const turnstileOk = await verifyTurnstile(body.turnstileToken as string | undefined, ip);
  if (!turnstileOk) return bad("TURNSTILE_FAILED", 403);

  if (rateLimited(ip)) return bad("RATE_LIMITED", 429);

  // --- Field validation ------------------------------------------------------
  const jobId = String(body.jobId ?? "").trim();
  const reasonLabel = String(body.reason ?? "").trim();
  const detailsRaw = String(body.details ?? "").trim();

  if (!UUID_RE.test(jobId)) return bad("JOB_ID_INVALID");
  const reason = canonicalReason(reasonLabel);
  if (!reason) return bad("REASON_INVALID");

  let details: string | null = null;
  if (detailsRaw) {
    if (detailsRaw.length > 1000) return bad("DETAILS_TOO_LONG");
    details = detailsRaw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim() || null;
  }

  // --- Persist ----------------------------------------------------------------
  try {
    const result = await createJobReport({ jobId, reason, details });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "UNKNOWN";
    return bad(message, message === "JOB_NOT_FOUND" ? 404 : 500);
  }
}
