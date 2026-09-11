import "server-only";

/**
 * Resend REST sender (spec §37, §63). Uses the plain REST API on purpose —
 * no SDK dependency (see BUILD_TRACKER §email design notes).
 *
 * Env: RESEND_API_KEY (send-only scope is sufficient), EMAIL_FROM
 * (e.g. `"BaliKerja" <no-reply@balikerja.id>`; free tier requires the domain
 * to be verified in Resend — otherwise the API rejects the send).
 */

const RESEND_ENDPOINT = "https://api.resend.com/emails";

export type EmailSendResult =
  | { sent: true; id: string }
  | { sent: false; error: string };

/** True when both required env vars are present (send attempts can still fail on provider side). */
export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return { sent: false, error: "EMAIL_NOT_CONFIGURED" };

  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [opts.to],
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      return { sent: false, error: `RESEND_${res.status}: ${body.slice(0, 300)}` };
    }

    const data = (await res.json()) as { id?: string };
    return { sent: true, id: data.id ?? "unknown" };
  } catch (err) {
    return { sent: false, error: err instanceof Error ? err.message : "UNKNOWN_ERROR" };
  }
}