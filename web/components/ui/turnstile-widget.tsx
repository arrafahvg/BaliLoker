"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Cloudflare Turnstile widget (spec §44 anti-spam).
 * Renders only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured; otherwise
 * renders nothing and the caller submits without a token (server-side
 * verification also skips when the secret is not configured).
 * Uses the "managed" widget — usually invisible to real users.
 */
export function useTurnstileToken() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [token, setToken] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!siteKey || !containerRef.current) return;

    const render = () => {
      const tw = (window as unknown as { turnstile?: { render: (el: HTMLElement, opts: Record<string, unknown>) => string; remove: (id: string) => void } }).turnstile;
      if (!tw || !containerRef.current || widgetIdRef.current !== null) return;
      widgetIdRef.current = tw.render(containerRef.current, {
        sitekey: siteKey,
        callback: (t: string) => setToken(t),
        "expired-callback": () => setToken(undefined),
        "error-callback": () => setToken(undefined),
      });
    };

    const existing = document.querySelector<HTMLScriptElement>("script[data-turnstile='1']");
    if (existing) {
      render();
    } else {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.dataset.turnstile = "1";
      script.onload = render;
      document.head.appendChild(script);
    }

    return () => {
      if (widgetIdRef.current !== null) {
        const tw = (window as unknown as { turnstile?: { remove: (id: string) => void } }).turnstile;
        tw?.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey]);

  const reset = useCallback(() => {
    setToken(undefined);
    if (widgetIdRef.current !== null) {
      const tw = (window as unknown as { turnstile?: { reset: (id?: string) => void } }).turnstile;
      tw?.reset(widgetIdRef.current ?? undefined);
    }
  }, []);

  return { containerRef, token, reset, enabled: Boolean(siteKey) };
}

/** Invisible mount point for the Turnstile widget. */
export function TurnstileMount({ containerRef }: { containerRef: React.RefObject<HTMLDivElement | null> }) {
  if (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return null;
  return <div ref={containerRef} aria-hidden="true" className="h-0 w-0 overflow-hidden" />;
}