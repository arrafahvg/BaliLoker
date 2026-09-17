import { NextResponse, type NextRequest } from "next/server";
import { headers } from "next/headers";
import { emptyCvData } from "@/lib/cv/resume";
import { createCvDocument } from "@/lib/cv/repository";

/**
 * POST /api/cv — start a new CV draft (docs/BALI_KERJA_CV_MAKER_SPEC.md §4).
 *
 * Body (optional): { lang?: "id" | "en" } — the document language, seeded from
 * the visitor's UI language so an English-speaking visitor starts with an
 * English document.
 *
 * Returns `{ token }` — the private edit URL is `/cv/{token}`.
 *
 * Deliberately NO Turnstile here: creating a draft is free, PII-free until the
 * user types, and rate-limited. Bot protection belongs on the money path
 * (Phase 2 order creation), which avoids the well-known
 * "widget-not-solved → TURNSTILE_FAILED blocks a real user" failure mode on the
 * very first interaction of the product.
 */

// 10 new drafts per IP per hour (§55 pattern used by /api/post-job).
const hits = new Map<string, { count: number; resetAt: number }>();
const MAX_PER_WINDOW = 10;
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

export async function POST(request: NextRequest) {
  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

  if (rateLimited(ip)) return bad("RATE_LIMITED", 429);

  // Body is optional; never fail creation because of a malformed/absent body.
  let lang: "id" | "en" = "id";
  try {
    const body = (await request.json()) as { lang?: unknown };
    if (body?.lang === "en") lang = "en";
  } catch {
    // no body — keep the default
  }

  const created = await createCvDocument(emptyCvData(lang));
  if (!created) return bad("CV_CREATE_FAILED", 500);

  return NextResponse.json({ ok: true, token: created.token });
}