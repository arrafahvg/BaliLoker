import { NextResponse, type NextRequest } from "next/server";

/**
 * POST /api/shorten — best-effort link shortening for the Manage Job link via
 * the free is.gd API (server-side to avoid CORS and to apply a hard timeout).
 * Body: { url }. Returns { short } (null when shortening failed) so the client
 * can always fall back to the original URL.
 */
export async function POST(request: NextRequest) {
  let body: { url?: unknown };
  try {
    body = (await request.json()) as { url?: unknown };
  } catch {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }
  const url = typeof body.url === "string" ? body.url.trim() : "";
  if (!/^https?:\/\/.+/i.test(url)) {
    return NextResponse.json({ error: "URL_REQUIRED" }, { status: 400 });
  }

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(
      `https://is.gd/create.php?format=json&url=${encodeURIComponent(url)}`,
      { signal: ctrl.signal, headers: { "User-Agent": "BaliKerja/1.0" } },
    );
    clearTimeout(timer);
    if (!res.ok) return NextResponse.json({ short: null });
    const data = (await res.json()) as { shorturl?: string };
    return NextResponse.json({ short: data.shorturl ?? null });
  } catch {
    // Shortener unavailable — never block the copy action on this.
    return NextResponse.json({ short: null });
  }
}
