"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
  reset: (id?: string) => void;
};

/**
 * Cloudflare Turnstile widget (spec §44 anti-spam).
 * Renders only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured; otherwise
 * renders nothing and the caller submits without a token (server-side
 * verification also skips when the secret is not configured).
 * Uses the "managed" widget — usually invisible to real users.
 *
 * Turnstile tokens are single-use and expire after ~5 minutes, so long forms
 * (multi-step post-job wizard, CV upload dialog) must NOT submit a token that
 * was solved on page load. Use `getToken()` right before submitting: it returns
 * the current token only if it is fresh, otherwise it re-runs the widget and
 * waits (up to `timeoutMs`) for a new one.
 */

const TOKEN_MAX_AGE_MS = 4 * 60 * 1000; // refresh before the 5-minute expiry

export function useTurnstileToken() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const tokenRef = useRef<{ value: string; at: number } | null>(null);
  const waiterRef = useRef<((t: string) => void) | null>(null);
  const [token, setToken] = useState<string | undefined>(undefined);

  const acceptToken = useCallback((t: string) => {
    tokenRef.current = { value: t, at: Date.now() };
    setToken(t);
    const waiter = waiterRef.current;
    waiterRef.current = null;
    waiter?.(t);
  }, []);

  /** Render the widget if the script is ready and it is not rendered yet. */
  const renderWidget = useCallback(() => {
    const tw = (window as unknown as { turnstile?: TurnstileApi }).turnstile;
    if (!tw || !containerRef.current || widgetIdRef.current !== null) return;
    widgetIdRef.current = tw.render(containerRef.current, {
      sitekey: siteKey,
      callback: acceptToken,
      "expired-callback": () => {
        tokenRef.current = null;
        setToken(undefined);
      },
      "error-callback": () => {
        tokenRef.current = null;
        setToken(undefined);
      },
    });
  }, [siteKey, acceptToken]);

  useEffect(() => {
    if (!siteKey || !containerRef.current) return;

    const existing = document.querySelector<HTMLScriptElement>("script[data-turnstile='1']");
    if (existing) {
      renderWidget();
    } else {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.dataset.turnstile = "1";
      script.onload = renderWidget;
      document.head.appendChild(script);
    }

    return () => {
      if (widgetIdRef.current !== null) {
        const tw = (window as unknown as { turnstile?: TurnstileApi }).turnstile;
        tw?.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, renderWidget]);

  const reset = useCallback(() => {
    tokenRef.current = null;
    setToken(undefined);
    if (widgetIdRef.current !== null) {
      const tw = (window as unknown as { turnstile?: TurnstileApi }).turnstile;
      tw?.reset(widgetIdRef.current ?? undefined);
    }
  }, []);

  /** Fresh token for an immediate submission (re-solves the widget when stale). */
  const getToken = useCallback(
    async (timeoutMs = 10_000): Promise<string | undefined> => {
      if (!siteKey) return undefined; // disabled — server skips verification too
      const tw = (window as unknown as { turnstile?: TurnstileApi }).turnstile;
      if (!tw) return undefined;

      const current = tokenRef.current;
      if (current && Date.now() - current.at < TOKEN_MAX_AGE_MS) return current.value;

      // Widget not rendered yet (mount may appear late, e.g. inside a dialog)?
      // Render it now, then wait for the solved token below.
      renderWidget();

      // Stale or missing — re-run the widget and wait for the new token.
      if (widgetIdRef.current !== null) tw.reset(widgetIdRef.current);
      tokenRef.current = null;
      setToken(undefined);

      return new Promise<string | undefined>((resolve) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          waiterRef.current = null;
          resolve(tokenRef.current?.value);
        }, timeoutMs);
        waiterRef.current = (t: string) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(t);
        };
      });
    },
    [siteKey, renderWidget],
  );

  return { containerRef, token, reset, getToken, enabled: Boolean(siteKey) };
}

/** Invisible mount point for the Turnstile widget. */
export function TurnstileMount({ containerRef }: { containerRef: React.RefObject<HTMLDivElement | null> }) {
  if (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return null;
  return <div ref={containerRef} aria-hidden="true" className="h-0 w-0 overflow-hidden" />;
}