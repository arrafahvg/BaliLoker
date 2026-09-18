"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TurnstileMount, useTurnstileToken } from "@/components/ui/turnstile-widget";
import { formatIDR } from "@/data/seed";
import CvIncompleteDialog, { missingCvSections } from "./cv-incomplete-dialog";
import type { CvData } from "@/lib/cv/resume";

/**
 * CV purchase / download panel (spec §6).
 *
 * Three paths, all decided by the SERVER:
 *  1. free product or 100% discount → the order settles internally and this card
 *     only learns `paid: true` (the gateway is never called);
 *  2. normal price → the server returns a Midtrans Snap URL and we navigate there;
 *  3. already paid → straight to the print/PDF surface.
 *
 * After returning from the gateway the webhook may still be in flight, so the
 * card polls the status endpoint briefly rather than telling the buyer their
 * payment failed.
 */

const POLL_INTERVAL_MS = 2500;
const POLL_MAX_TRIES = 6;

/** Short date label for the paid access window (falls back to raw ISO). */
function formatAccessDate(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return iso;
  try {
    return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
}

export default function CvCheckoutCard({
  token,
  data,
  priceIdr,
  purchased,
  returnedFromPayment,
  pendingPayment,
  accessExpiresAt,
}: {
  token: string;
  /** Current editor payload — sent with the optional email so a purchase can
   *  never lose the last edits typed before the buyer hit "pay". */
  data: CvData;
  priceIdr: number | null;
  purchased: boolean;
  /** True when the URL carries a gateway order id (we just came back). */
  returnedFromPayment: boolean;
  /**
   * The buyer's unfinished order, when one exists (they closed the Snap tab
   * mid-payment). Without this the card used to have nothing to offer and the
   * order became impossible to finish — see the resume/change-method buttons.
   */
  pendingPayment?: {
    externalId: string;
    amountIdr: number;
    /** Hosted page for the SAME order; null when it cannot be reopened. */
    resumeUrl: string | null;
  } | null;
  /** Paid access window end (ISO) — shown once purchased. */
  accessExpiresAt?: string | null;
}) {
  const { t } = useLang();
  const router = useRouter();
  const turnstile = useTurnstileToken();
  const [paid, setPaid] = useState(purchased);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirmIncomplete, setConfirmIncomplete] = useState(false);
  /** Which money action the incomplete-CV dialog is guarding. */
  const [pendingMode, setPendingMode] = useState<"pay" | "restart">("pay");
  const triesRef = useRef(0);

  useEffect(() => {
    setPaid(purchased);
  }, [purchased]);

  const isFree = priceIdr !== null && priceIdr <= 0;

  const confirmPaid = useCallback(() => {
    setPaid(true);
    setWaiting(false);
    setNotice("");
    router.refresh();
  }, [router]);

  // Manual re-check: ask the gateway (POST) instead of only polling, so a webhook
  // that was lost or delayed never leaves the buyer waiting on the auto-poll.
  const checkStatus = useCallback(async () => {
    if (checking) return;
    setChecking(true);
    setNotice("");
    try {
      const res = await fetch(`/api/cv/${token}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
        cache: "no-store",
      });
      const json = (await res.json().catch(() => ({}))) as { paid?: boolean };
      if (json?.paid) {
        confirmPaid();
      } else {
        setNotice(t("cv_waiting_payment"));
      }
    } catch {
      setNotice(t("cv_buy_error"));
    } finally {
      setChecking(false);
    }
  }, [checking, confirmPaid, t, token]);

  const openPrint = useCallback(() => {
    window.open(`/cv/${token}/print`, "_blank", "noopener,noreferrer");
  }, [token]);

  const runPay = useCallback(async (mode: "pay" | "restart" = "pay") => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      // Persist the optional email first — it is only used to re-send the link.
      const trimmed = email.trim();
      if (trimmed) {
        await fetch(`/api/cv/${token}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data, contactEmail: trimmed }),
        }).catch(() => undefined);
      }

      const turnstileToken = await turnstile.getToken();
      // Tokens are single-use: reset right after reading so a retry always
      // solves a fresh one instead of reusing a consumed token.
      turnstile.reset();

      const res = await fetch(`/api/cv/${token}/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ turnstileToken, mode }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        paid?: boolean;
        redirectUrl?: string | null;
        error?: string;
      };
      if (!res.ok) throw new Error(json?.error ?? "ORDER_FAILED");
      if (json.paid) {
        confirmPaid();
        return;
      }
      if (json.redirectUrl) {
        window.location.href = json.redirectUrl;
        return;
      }
      throw new Error("PAYMENT_UNAVAILABLE");
    } catch {
      setError(t("cv_buy_error"));
    } finally {
      setBusy(false);
    }
  }, [busy, confirmPaid, data, email, t, token, turnstile]);

  const missingSections = missingCvSections(data);

  /**
   * Advisory guard before paying/downloading: warn once when obvious sections
   * are still empty, then let the user continue if they really want to.
   */
  const pay = (mode: "pay" | "restart" = "pay") => {
    if (missingSections.length) {
      setConfirmIncomplete(true);
      setPendingMode(mode);
      return;
    }
    void runPay(mode);
  };

  // Just returned from the gateway? Poll until the webhook settles the order.
  useEffect(() => {
    if (!returnedFromPayment || paid) return;
    setWaiting(true);
    const timer = setInterval(async () => {
      triesRef.current += 1;
      try {
        const res = await fetch(`/api/cv/${token}/status`, { cache: "no-store" });
        const json = (await res.json().catch(() => ({}))) as { paid?: boolean };
        if (json?.paid) {
          clearInterval(timer);
          confirmPaid();
          return;
        }
      } catch {
        // transient — keep polling
      }
      if (triesRef.current >= POLL_MAX_TRIES) {
        clearInterval(timer);
        setWaiting(false);
      }
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [confirmPaid, paid, returnedFromPayment, token]);

  const priceLabel = priceIdr === null ? "" : isFree ? t("cv_free") : formatIDR(priceIdr);
  /** An unfinished order exists — offer "continue" / "change method" instead of
   *  a plain buy button that used to dead-end on "could not start payment". */
  const hasPending = Boolean(pendingPayment);

  return (
    <div id="cv-checkout" className="mt-3 rounded-xl border border-border bg-background p-4">
      {paid ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-emerald-700">{t("cv_paid_ready")}</p>
            <Button type="button" size="sm" onClick={openPrint} className="rounded-full">
              <Download className="h-4 w-4" />
              {t("cv_print")}
            </Button>
          </div>
          {accessExpiresAt ? (
            <p className="text-[11px] text-muted-foreground">
              {t("cv_access_until").replace("{date}", formatAccessDate(accessExpiresAt))}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-[11px] leading-relaxed text-muted-foreground">{t("cv_access_terms")}</p>
          {waiting ? (
            <p className="flex items-center gap-2 text-xs font-medium text-primary">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-primary" />
              {t("cv_checking_payment")}
            </p>
          ) : null}

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {hasPending ? t("cv_pay_pending_notice") : t("cv_unpaid_notice")}
            </p>
            {priceLabel ? (
              <span className="font-heading text-lg font-extrabold text-foreground">{priceLabel}</span>
            ) : null}
          </div>

          {!isFree ? (
            <div>
              <label htmlFor="cv-pay-email" className="mb-1 block text-xs font-medium text-foreground">
                {t("cv_pay_email_label")}
              </label>
              <Input
                id="cv-pay-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">{t("cv_pay_email_hint")}</p>
            </div>
          ) : null}

          {hasPending && pendingPayment?.resumeUrl ? (
            /* Unfinished order: reopen the SAME Snap page (no extra charge), or
               switch method — which needs a new order because Snap pins the
               method once one is chosen. */
            <>
              <a
                href={pendingPayment.resumeUrl}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
              >
                <ExternalLink className="h-4 w-4" />
                {t("cv_pay_resume")}
              </a>
              <p className="text-[11px] text-muted-foreground">{t("cv_pay_resume_hint")}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => pay("restart")}
                disabled={busy}
                className="w-full rounded-full"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {busy ? t("cv_buy_processing") : t("cv_pay_change")}
              </Button>
              <p className="text-[11px] text-muted-foreground">{t("cv_pay_change_hint")}</p>
            </>
          ) : (
            <Button
              type="button"
              onClick={() => pay()}
              disabled={busy || priceIdr === null}
              className="w-full rounded-full"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {busy ? t("cv_buy_processing") : isFree ? t("cv_buy_free") : t("cv_buy")}
            </Button>
          )}

          {error ? <p className="text-sm font-medium text-destructive">{error}</p> : null}

          {!isFree ? (
            <button
              type="button"
              onClick={checkStatus}
              disabled={checking}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-60"
            >
              {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {checking ? t("cv_checking_payment") : t("cv_check_payment")}
            </button>
          ) : null}
          {notice ? <p className="text-xs font-medium text-muted-foreground">{notice}</p> : null}
          <TurnstileMount containerRef={turnstile.containerRef} />
        </div>
      )}

      {confirmIncomplete ? (
        <CvIncompleteDialog
          missing={missingSections}
          onCancel={() => setConfirmIncomplete(false)}
          onConfirm={() => {
            setConfirmIncomplete(false);
            void runPay(pendingMode);
          }}
        />
      ) : null}
    </div>
  );
}