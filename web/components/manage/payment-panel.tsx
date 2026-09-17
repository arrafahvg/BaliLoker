"use client";

import { useState } from "react";
import { CreditCard, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n/context";
import { formatIDR } from "@/data/seed";
import PaymentStatusCheck from "./payment-status-check";

/**
 * Unfinished-payment panel for /manage/job/[token] (spec §6, §13).
 *
 * The employer closes the Midtrans Snap tab before paying and lands back here.
 * Previously the page only printed "PENDING_PAYMENT" with no action at all, so
 * the listing could never be paid for again. This panel always offers a way
 * forward:
 *
 *  - "Continue payment" reopens the SAME Snap page (same order, no extra cost);
 *  - "Change payment method" abandons that session and starts a new order,
 *    which is the only honest way to switch: Snap pins the method once one is
 *    chosen (a Virtual Account number or QRIS code cannot be changed in place).
 *    The server checks the gateway first, so switching can never double-charge.
 *
 * The management token is the employer's credential (spec §14), so it is also
 * what authorises the payment call — same check as the post-job wizard.
 */
export default function PaymentPanel({
  token,
  submissionId,
  resumeUrl,
  amountIdr,
}: {
  /** Private management token — the employer's own credential (§14). */
  token: string;
  submissionId: string;
  /** Hosted page for the unfinished order; null when it cannot be reopened. */
  resumeUrl: string | null;
  amountIdr: number | null;
}) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const open = async (mode: "pay" | "restart") => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/payments/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId, managementToken: token, mode }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        redirectUrl?: string | null;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "PAYMENT_FAILED");
      if (json.redirectUrl) {
        window.location.href = json.redirectUrl;
        return;
      }
      // No gateway session came back: the order settled meanwhile (webhook) or
      // the gateway is not configured. Re-render from the server rather than
      // guessing the new state here.
      window.location.reload();
    } catch {
      setError(t("manage_pay_error"));
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950">
      <h3 className="font-heading text-sm font-bold text-amber-800 dark:text-amber-300">
        {t("manage_pay_pending_title")}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-amber-800/90 dark:text-amber-300/90">
        {t("manage_pay_pending_body")}
      </p>
      {amountIdr !== null ? (
        <p className="mt-2 text-sm font-semibold text-amber-800 dark:text-amber-300">
          {t("manage_pay_amount")}: {formatIDR(amountIdr)}
        </p>
      ) : null}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        {/* A webhook can settle the order moments later — let the employer re-check
            without having to open the gateway again. */}
        <PaymentStatusCheck token={token} />
        {resumeUrl ? (
          <a
            href={resumeUrl}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <CreditCard className="h-4 w-4" />
            {t("manage_pay_resume")}
          </a>
        ) : (
          <Button
            type="button"
            onClick={() => open("pay")}
            disabled={busy}
            className="rounded-full"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
            {busy ? t("manage_pay_working") : t("manage_pay_now")}
          </Button>
        )}
        {resumeUrl ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => open("restart")}
            disabled={busy}
            className="rounded-full"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {t("manage_pay_change")}
          </Button>
        ) : null}
      </div>

      {resumeUrl ? (
        <p className="mt-2 text-[11px] leading-relaxed text-amber-800/80 dark:text-amber-300/80">
          {t("manage_pay_change_note")}
        </p>
      ) : null}
      <p className="mt-1 text-[11px] leading-relaxed text-amber-800/80 dark:text-amber-300/80">
        {t("manage_pay_hint")}
      </p>
      {error ? <p className="mt-2 text-sm font-medium text-destructive">{error}</p> : null}
    </div>
  );
}
