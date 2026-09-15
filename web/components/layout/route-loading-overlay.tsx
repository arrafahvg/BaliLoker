"use client";

import { useEffect, useRef, useState } from "react";
import { Waves } from "lucide-react";
import { useLang } from "@/lib/i18n/context";

/**
 * Route-loading overlay: dims the current page and shows a centered card with
 * the site branding + spinner while a client-side navigation is in flight.
 *
 * Why it is client-only: the app used to get this from a root `app/loading.tsx`
 * Suspense boundary. That boundary pre-streamed the app shell, and once the
 * first byte is on the wire the HTTP status is locked — so every `notFound()` /
 * `permanentRedirect()` (and every SSR error) silently became an HTTP 200
 * (soft 404s, client-side-only redirects). This component renders `null` on the
 * server, adds no Suspense boundary and touches no request, so 404/308 stay
 * correct while navigations still get instant, branded feedback.
 *
 * Coverage: every internal link click (capture-phase listener) plus programmatic
 * navigations that call `setRouteLoading(true)` — the listener cannot see
 * `router.push()` (hero search form, /jobs server search).
 */

const MIN_VISIBLE_MS = 300; // once shown, stay visible long enough to not flicker
const SAFETY_TIMEOUT_MS = 10_000; // never leave the overlay stuck on screen
const WATCH_INTERVAL_MS = 60; // how often we check whether the router committed

/**
 * How long to wait before showing the overlay.
 *
 * Fast connections get a long threshold: ordinary navigations complete before
 * it elapses and the overlay simply never appears (no flash). Slow connections
 * get a short threshold so the branded spinner still shows up quickly.
 */
function showDelayMs(): number {
  const connection = typeof navigator !== "undefined" && "connection" in navigator
    ? (navigator as Navigator & { connection?: { effectiveType?: string; saveData?: boolean } }).connection
    : undefined;
  if (connection) {
    if (connection.saveData) return 150;
    switch (connection.effectiveType) {
      case "slow-2g":
      case "2g":
        return 150;
      case "3g":
        return 400;
      // Fast links: pages here still take ~0.5-1.5s to render server-side, so
      // the threshold must sit above that — only genuinely long loads show it.
      case "4g":
      default:
        return 1500;
    }
  }
  // API unavailable (e.g. some browsers) — conservative default: only show when
  // the navigation really drags.
  return 1500;
}

type Listener = (active: boolean) => void;

const listeners = new Set<Listener>();

/**
 * Drives the overlay from code. Call `setRouteLoading(true)` right before a
 * programmatic navigation; the overlay hides itself as soon as the URL commits
 * (with the safety timeout as a backstop).
 */
export function setRouteLoading(active: boolean) {
  listeners.forEach((listener) => listener(active));
}

/** Click targets that should NOT show a page-loading overlay. */
function isOverlayWorthyClick(event: MouseEvent): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;

  const target = event.target as Element | null;
  const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!anchor) return false;
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute("download")) return false;
  if (anchor.dataset.noRouteLoading !== undefined) return false;

  // Controls nested inside a link (job-card quick-apply / share buttons) must
  // not trigger a page-loading overlay — they handle their own click.
  const control = target?.closest?.(
    "button, [role='button'], input, select, textarea, label, [data-no-route-loading]",
  );
  if (control && control !== anchor) return false;

  const href = anchor.getAttribute("href") ?? "";
  if (!href || href.startsWith("#")) return false;

  let url: URL;
  try {
    url = new URL(anchor.href);
  } catch {
    return false;
  }
  if (url.origin !== window.location.origin) return false;
  // Admin routes already have their own loading UI (`app/admin/(dashboard)/loading.tsx`).
  if (url.pathname.startsWith("/admin")) return false;
  // Same URL (also covers hash-only moves within the current page): nothing loads.
  if (url.pathname === window.location.pathname && url.search === window.location.search) return false;

  return true;
}

export default function RouteLoadingOverlay({ logoUrl = "" }: { logoUrl?: string }) {
  const { t } = useLang();
  const [visible, setVisible] = useState(false);

  // Refs so timers/listeners are created once and never re-bound per render.
  const showTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const shownAt = useRef(0);
  const startHref = useRef("");
  const visibleRef = useRef(false);

  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);

  useEffect(() => {
    const clearTimers = () => {
      if (showTimer.current) clearTimeout(showTimer.current);
      if (hideTimer.current) clearTimeout(hideTimer.current);
      if (safetyTimer.current) clearTimeout(safetyTimer.current);
      if (pollTimer.current) clearInterval(pollTimer.current);
      showTimer.current = null;
      hideTimer.current = null;
      safetyTimer.current = null;
      pollTimer.current = null;
    };

    /** Navigation is done (or was cancelled): hide, keeping a brief minimum. */
    const end = () => {
      clearTimers();
      if (!visibleRef.current) return;
      const remaining = MIN_VISIBLE_MS - (Date.now() - shownAt.current);
      if (remaining > 0) hideTimer.current = setTimeout(() => setVisible(false), remaining);
      else setVisible(false);
    };

    /** A navigation just started: watch for the URL commit that finishes it. */
    const begin = () => {
      if (pollTimer.current !== null) return;
      startHref.current = window.location.href;
      // The App Router commits by pushing a history entry, so a changed URL means
      // the new route is there (this also covers query-only moves like ?q=…).
      pollTimer.current = setInterval(() => {
        if (window.location.href !== startHref.current) end();
      }, WATCH_INTERVAL_MS);
      showTimer.current = setTimeout(() => {
        showTimer.current = null;
        shownAt.current = Date.now();
        setVisible(true);
        safetyTimer.current = setTimeout(() => setVisible(false), SAFETY_TIMEOUT_MS);
      }, showDelayMs());
    };

    const onDocumentClick = (event: MouseEvent) => {
      if (isOverlayWorthyClick(event)) begin();
    };
    // bfcache restores (back/forward) must never leave the overlay on screen.
    const onPageShow = () => end();
    const listener: Listener = (active) => (active ? begin() : end());

    // Capture phase: Next's own click handler calls preventDefault(), so the
    // event has to be inspected before it reaches the link.
    document.addEventListener("click", onDocumentClick, true);
    window.addEventListener("pageshow", onPageShow);
    listeners.add(listener);

    // Dev-only visual check: open any page with ?rll=1 to keep the card on screen.
    if (process.env.NODE_ENV !== "production" && window.location.search.includes("rll=1")) begin();

    return () => {
      document.removeEventListener("click", onDocumentClick, true);
      window.removeEventListener("pageshow", onPageShow);
      listeners.delete(listener);
      clearTimers();
    };
  }, []);

  // Nothing at all while idle — keeps the server HTML byte-identical to before.
  if (!visible) return null;

  return (
    <div
      data-route-loading-overlay=""
      // Dimmed + blurred backdrop (owner request): the page stays dimly visible
      // behind a translucent scrim with backdrop blur while navigation runs.
      className="fixed inset-0 z-[100] flex items-center justify-center bg-foreground/25 p-6 backdrop-blur-sm"
    >
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="flex flex-col items-center gap-4 text-center"
      >
        {logoUrl ? (
          // Admin-uploaded logo via /admin/settings → Branding (same source as the header).
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="BaliKerja" className="h-10 w-auto max-w-[180px] object-contain" />
        ) : (
          <>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Waves className="h-5 w-5" />
            </span>
            <span className="font-heading text-lg font-extrabold tracking-tight">
              Bali<span className="text-primary">Kerja</span>
            </span>
          </>
        )}
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-muted border-t-ring motion-reduce:animate-none" />
        <p className="text-sm font-semibold text-foreground drop-shadow-[0_1px_2px_rgb(255_255_255/0.9)]">
          {t("loading")}
        </p>
      </div>
    </div>
  );
}