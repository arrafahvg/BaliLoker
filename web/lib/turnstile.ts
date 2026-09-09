import "server-only";

/**
 * Cloudflare Turnstile verification (spec §44 anti-spam).
 * Skips verification when no secret is configured (local dev); blocks when
 * configured and the token fails.
 */
export async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true; // not configured — dev mode
  if (!token) return false;

  // Only forward the client IP when it is a plausible public address —
  // a mismatched remoteip (proxy chain, "local", private IP) makes siteverify
  // reject an otherwise-valid token.
  const plausibleIp =
    ip &&
    ip !== "local" &&
    !/^(10\.|127\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|::1|fc|fd)/.test(ip) &&
    /^[0-9a-fA-F.:]+$/.test(ip)
      ? ip
      : undefined;

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(
        plausibleIp ? { secret, response: token, remoteip: plausibleIp } : { secret, response: token },
      ),
    });
    const data = (await res.json()) as { success: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
