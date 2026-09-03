import { NextResponse } from "next/server";
import { runMaintenance } from "@/lib/jobs/expiration";

/**
 * Scheduled maintenance endpoint (spec §48, §49).
 *
 * Runs job expiration (PUBLISHED → EXPIRED past publication_end) and stale
 * payment cleanup. Designed for Vercel Cron: when CRON_SECRET is set, Vercel
 * automatically sends `Authorization: Bearer <CRON_SECRET>` and unauthenticated
 * calls are rejected (§44). Also safe to trigger manually from any scheduler.
 *
 * Idempotent: safe to hit repeatedly; second run finds nothing to expire.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization") ?? "";
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production" && process.env.VERCEL) {
    // Deployment guard: production must not leave this endpoint open (§44).
    return NextResponse.json({ error: "CRON_SECRET_NOT_CONFIGURED" }, { status: 500 });
  }

  try {
    const result = await runMaintenance();
    return NextResponse.json(result);
  } catch (err) {
    console.error("CRON_MAINTENANCE_FAILED:", err);
    return NextResponse.json({ error: "MAINTENANCE_FAILED" }, { status: 500 });
  }
}
