import { NextResponse, type NextRequest } from "next/server";
import { parseCvData, isEmail } from "@/lib/cv/resume";
import { getCvDocumentByToken, isCvAccessExpired, isValidCvToken, saveCvDocument } from "@/lib/cv/repository";

/**
 * PATCH /api/cv/[token] — autosave a CV draft (docs/BALI_KERJA_CV_MAKER_SPEC.md §4).
 *
 * Body: { data: CvData }
 *
 * The private token is the credential (no accounts), so the token is validated
 * before any query and every write is throttled per token. The payload is size
 * capped, then normalised by `parseCvData()` — malformed input is repaired
 * rather than rejected, because an autosave failing on one stray field would
 * lose the user's work.
 *
 * There is intentionally no GET: the editor receives its initial data from the
 * server component that renders `/cv/[token]`.
 */

// 120 writes per token per 5 minutes — far above any real typing cadence.
const writes = new Map<string, { count: number; resetAt: number }>();
const MAX_WRITES = 120;
const WINDOW_MS = 5 * 60 * 1000;

function throttled(token: string): boolean {
  const now = Date.now();
  const e = writes.get(token);
  if (!e || e.resetAt < now) {
    writes.set(token, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  e.count += 1;
  return e.count > MAX_WRITES;
}

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isValidCvToken(token)) return bad("CV_NOT_FOUND", 404);

  // Paid access window (migration 021): expired links are read-only at the API
  // level too — the editor UI gates first, this is the enforcement.
  const existingDoc = await getCvDocumentByToken(token);
  if (!existingDoc) return bad("CV_NOT_FOUND", 404);
  if (isCvAccessExpired(existingDoc)) return bad("CV_ACCESS_EXPIRED", 410);

  // Read as text first so an oversized body is rejected before JSON.parse.
  const raw = await request.text();
  if (raw.length > 30000) return bad("CV_TOO_LARGE", 413);

  let body: { data?: unknown; contactEmail?: unknown };
  try {
    body = JSON.parse(raw) as { data?: unknown; contactEmail?: unknown };
  } catch {
    return bad("INVALID_JSON");
  }

  const parsed = parseCvData(body?.data);
  if (!parsed.data) return bad(parsed.errors?.[0]?.code ?? "CV_INVALID");

  // Optional contact email — used ONLY to re-send the private link and the
  // receipt. Absent key = leave unchanged; empty string = clear it.
  let contactEmail: string | null | undefined;
  if (typeof body?.contactEmail === "string") {
    const trimmed = body.contactEmail.trim().toLowerCase();
    if (trimmed.length > 120) return bad("CV_EMAIL_TOO_LONG");
    if (trimmed && !isEmail(trimmed)) return bad("CV_EMAIL_INVALID");
    contactEmail = trimmed || null;
  }

  if (throttled(token)) return bad("RATE_LIMITED", 429);

  // A document becomes SAVED as soon as it has a usable name; drafts stay DRAFT
  // so admins can tell "started but abandoned" apart from "actually filled in".
  // saveCvDocument() guards this: a PURCHASED document is never downgraded, so
  // a paying user can keep editing and re-downloading forever.
  const status = parsed.data.basics.fullName.trim().length >= 2 ? "SAVED" : "DRAFT";
  const saved = await saveCvDocument(token, parsed.data, {
    status,
    ...(contactEmail !== undefined ? { contactEmail } : {}),
  });
  if (!saved) {
    // Distinguish "token no longer exists" (404) from a real write failure (500).
    const existing = await getCvDocumentByToken(token);
    return existing ? bad("CV_SAVE_FAILED", 500) : bad("CV_NOT_FOUND", 404);
  }

  return NextResponse.json({ ok: true, updatedAt: saved.updatedAt, status: saved.status });
}