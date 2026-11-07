"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GripVertical,
  Link as LinkIcon,
  MessageCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Lang } from "@/types";
import type { FloatingSocialLink } from "@/lib/floating-social-links";

export interface FloatingCTAProps {
  id?: string;
  title: string;
  socialLinks: FloatingSocialLink[];
  lang: Lang;
  draggable?: boolean;
  persistPosition?: boolean;
  storageKey?: string;
  collapseAriaLabel?: string;
  dragHandleAriaLabel?: string;
  expandAriaLabel?: string;
  dragAnnouncement?: string;
  dockAnnouncement?: string;
  className?: string;
}

type DockSide = "left" | "right";

interface StoredPanelPosition {
  top: number;
  side: DockSide;
  version: 3;
}

const DEFAULT_STORAGE_KEY = "balikerja:floating-instagram-cta:panel-position";
const DESKTOP_BOTTOM_CLEARANCE = 16;
const MOBILE_BOTTOM_CLEARANCE = 80;
const HEADER_CLEARANCE = 8;
const FALLBACK_HEADER_HEIGHT = 64;

function SocialLogo({
  icon,
  className,
}: {
  icon: FloatingSocialLink["icon"];
  className?: string;
}) {
  if (icon === "instagram") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    );
  }
  if (icon === "facebook") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.3v3h2.8v8h3.4z" />
      </svg>
    );
  }
  if (icon === "whatsapp") return <MessageCircle className={className} aria-hidden="true" />;
  return <LinkIcon className={className} aria-hidden="true" />;
}

function socialLogoBackground(icon: FloatingSocialLink["icon"]) {
  if (icon === "instagram") return "bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]";
  if (icon === "facebook") return "bg-[#1877F2]";
  if (icon === "whatsapp") return "bg-[#25D366]";
  return "bg-primary";
}

export function FloatingCTA({
  id = "balikerja-floating-cta",
  title,
  socialLinks,
  lang,
  draggable = true,
  persistPosition = true,
  storageKey = DEFAULT_STORAGE_KEY,
  collapseAriaLabel = "Collapse Instagram widget",
  dragHandleAriaLabel = "Drag vertically to move widget",
  expandAriaLabel = "Expand Instagram widget",
  dragAnnouncement = "Widget moved to {position} pixels from the top",
  dockAnnouncement = "Widget docked to the {side} edge",
  className,
}: FloatingCTAProps) {
  const activeLinks = socialLinks.filter((link) => link.enabled && link.href);
  const [isExpanded, setIsExpanded] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const [top, setTop] = React.useState(FALLBACK_HEADER_HEIGHT + HEADER_CLEARANCE);
  const [dockSide, setDockSide] = React.useState<DockSide>("right");
  const [maxHeight, setMaxHeight] = React.useState<number>();
  const [announcement, setAnnouncement] = React.useState("");
  const widgetRef = React.useRef<HTMLElement>(null);
  const currentTopRef = React.useRef(top);
  const dockSideRef = React.useRef<DockSide>("right");
  const startPointerXRef = React.useRef(0);
  const startPointerYRef = React.useRef(0);
  const startTopRef = React.useRef(top);
  const isDraggingRef = React.useRef(false);

  const getBounds = React.useCallback(() => {
    const header = document.querySelector("header");
    const headerBottom = header?.getBoundingClientRect().bottom ?? FALLBACK_HEADER_HEIGHT;
    const mobileMenuOpen =
      window.innerWidth < 768 && header?.getAttribute("data-mobile-menu-open") === "true";
    const minTop = Math.max(
      FALLBACK_HEADER_HEIGHT + HEADER_CLEARANCE,
      mobileMenuOpen ? FALLBACK_HEADER_HEIGHT : headerBottom + HEADER_CLEARANCE
    );
    const bottomClearance =
      window.innerWidth < 768 ? MOBILE_BOTTOM_CLEARANCE : DESKTOP_BOTTOM_CLEARANCE;
    const availableHeight = Math.max(0, window.innerHeight - minTop - bottomClearance);
    const widgetHeight = widgetRef.current?.offsetHeight ?? 0;
    const maxTop = Math.max(minTop, window.innerHeight - widgetHeight - bottomClearance);

    return { minTop, maxTop, availableHeight };
  }, []);

  const clampTop = React.useCallback(
    (value: number) => {
      const { minTop, maxTop } = getBounds();
      return Math.max(minTop, Math.min(maxTop, value));
    },
    [getBounds]
  );

  const savePosition = React.useCallback(
    (value: number, side = dockSideRef.current) => {
      if (!persistPosition) return;
      try {
        const payload: StoredPanelPosition = { top: value, side, version: 3 };
        window.localStorage.setItem(storageKey, JSON.stringify(payload));
      } catch {
        // Storage may be unavailable in private browsing or restricted contexts.
      }
    },
    [persistPosition, storageKey]
  );

  const setDockSideValue = React.useCallback((side: DockSide) => {
    dockSideRef.current = side;
    setDockSide(side);
  }, []);

  const setClampedTop = React.useCallback(
    (value: number) => {
      const nextTop = clampTop(value);
      currentTopRef.current = nextTop;
      setTop(nextTop);
      return nextTop;
    },
    [clampTop]
  );

  React.useEffect(() => {
    const syncPosition = () => {
      const { minTop, availableHeight } = getBounds();
      setMaxHeight(availableHeight);

      let nextTop = currentTopRef.current;
      let nextSide: DockSide = "right";
      try {
        const storedValue = window.localStorage.getItem(storageKey);
        if (storedValue) {
          const parsed = JSON.parse(storedValue) as {
            top?: unknown;
            side?: unknown;
            version?: unknown;
          };
          if (
            (parsed.version === 2 || parsed.version === 3) &&
            typeof parsed.top === "number" &&
            Number.isFinite(parsed.top)
          ) {
            nextTop = parsed.top;
            if (parsed.version === 3 && (parsed.side === "left" || parsed.side === "right")) {
              nextSide = parsed.side;
            }
          } else {
            nextTop = minTop;
          }
        }
      } catch {
        nextTop = minTop;
      }
      dockSideRef.current = nextSide;
      setDockSide(nextSide);
      setClampedTop(nextTop);
    };

    syncPosition();
    window.addEventListener("resize", syncPosition);
    window.addEventListener("orientationchange", syncPosition);

    const header = document.querySelector("header");
    const resizeObserver =
      header && typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncPosition) : null;
    if (header) resizeObserver?.observe(header);

    return () => {
      window.removeEventListener("resize", syncPosition);
      window.removeEventListener("orientationchange", syncPosition);
      resizeObserver?.disconnect();
    };
  }, [getBounds, setClampedTop, storageKey]);

  React.useEffect(() => {
    if (!isExpanded) return;
    const widget = widgetRef.current;
    if (!widget || typeof ResizeObserver === "undefined") return;

    const resizeObserver = new ResizeObserver(() => {
      const nextTop = setClampedTop(currentTopRef.current);
      setMaxHeight(getBounds().availableHeight);
      savePosition(nextTop);
    });
    resizeObserver.observe(widget);
    return () => resizeObserver.disconnect();
  }, [getBounds, isExpanded, savePosition, setClampedTop]);

  React.useEffect(() => {
    if (!isExpanded) return;

    const collapseOnOutsidePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !widgetRef.current?.contains(event.target)) {
        setIsExpanded(false);
      }
    };

    document.addEventListener("pointerdown", collapseOnOutsidePointerDown);
    return () => document.removeEventListener("pointerdown", collapseOnOutsidePointerDown);
  }, [isExpanded]);

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggable || (event.button !== 0 && event.pointerType === "mouse")) return;

    const dragHandle = event.currentTarget;
    startPointerXRef.current = event.clientX;
    startPointerYRef.current = event.clientY;
    startTopRef.current = currentTopRef.current;
    isDraggingRef.current = false;
    let didChangeSide = false;
    dragHandle.setPointerCapture(event.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - startPointerXRef.current;
      const deltaY = moveEvent.clientY - startPointerYRef.current;
      if (!isDraggingRef.current && (Math.abs(deltaX) > 5 || Math.abs(deltaY) > 5)) {
        isDraggingRef.current = true;
        setIsDragging(true);
      }
      if (isDraggingRef.current) {
        setClampedTop(startTopRef.current + deltaY);
        if (!didChangeSide && Math.abs(deltaX) >= 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.25) {
          const nextSide: DockSide = deltaX < 0 ? "left" : "right";
          if (nextSide !== dockSideRef.current) {
            setDockSideValue(nextSide);
            didChangeSide = true;
          }
        }
      }
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);

      if (isDraggingRef.current) {
        const nextTop = currentTopRef.current;
        setIsDragging(false);
        isDraggingRef.current = false;
        savePosition(nextTop);
        setAnnouncement(
          didChangeSide
            ? dockAnnouncement.replace("{side}", dockSideRef.current)
            : dragAnnouncement.replace("{position}", String(Math.round(nextTop)))
        );
      }

      if (dragHandle.hasPointerCapture(upEvent.pointerId)) {
        dragHandle.releasePointerCapture(upEvent.pointerId);
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  };

  const handleDragKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const delta = event.key === "ArrowUp" ? -24 : event.key === "ArrowDown" ? 24 : 0;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const nextSide: DockSide = event.key === "ArrowLeft" ? "left" : "right";
      setDockSideValue(nextSide);
      savePosition(currentTopRef.current, nextSide);
      setAnnouncement(dockAnnouncement.replace("{side}", nextSide));
      return;
    }
    if (delta === 0) return;
    event.preventDefault();
    const nextTop = setClampedTop(currentTopRef.current + delta);
    savePosition(nextTop);
    setAnnouncement(dragAnnouncement.replace("{position}", String(Math.round(nextTop))));
  };

  if (activeLinks.length === 0) return null;

  return (
    <>
      {announcement && (
        <div className="sr-only" aria-live="polite">
          {announcement}
        </div>
      )}
      <aside
        id={id}
        ref={widgetRef}
        role="complementary"
        aria-label={title}
        style={{ top, maxHeight }}
        className={cn(
          "group fixed z-40 overflow-y-auto overscroll-contain select-none",
          "max-w-[calc(100vw-12px)] border border-border/80 shadow-xl shadow-black/10 backdrop-blur-md max-md:backdrop-blur-[2px]",
          dockSide === "right" ? "right-0 border-r-0" : "left-0 border-l-0",
          isDragging
            ? "transition-none"
            : "transition-[width,top,left,right,border-radius,box-shadow,background-color] duration-300 ease-out motion-reduce:transition-none",
          isExpanded
            ? cn(
                "w-[min(320px,calc(100vw-40px))] sm:w-[min(410px,calc(100vw-12px))] bg-card/95",
                dockSide === "right" ? "rounded-l-2xl" : "rounded-r-2xl"
              )
            : cn(
                "w-[56px] bg-card/40 max-md:bg-card/35",
                dockSide === "right" ? "rounded-l-2xl" : "rounded-r-2xl"
              ),
          isDragging && "cursor-grabbing shadow-2xl shadow-black/20 ring-2 ring-primary/40",
          className
        )}
      >
        {isExpanded ? (
          <div className="p-2.5 sm:p-3.5">
            <div className="flex items-center justify-between gap-2 pb-2">
              <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
                <button
                  type="button"
                  aria-label={dragHandleAriaLabel}
                  disabled={!draggable}
                  onPointerDown={handlePointerDown}
                  onKeyDown={handleDragKeyDown}
                  className={cn(
                    "flex h-7 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground touch-none sm:h-8 sm:w-7",
                    draggable && "cursor-grab hover:bg-muted/70 hover:text-foreground active:cursor-grabbing",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
                  )}
                >
                  <GripVertical className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="truncate text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  BaliKerja
                </span>
              </div>
              <button
                type="button"
                aria-label={collapseAriaLabel}
                aria-expanded={isExpanded}
                onClick={() => setIsExpanded(false)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:w-8"
              >
                {dockSide === "right" ? (
                  <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                ) : (
                  <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="space-y-2.5">
              {activeLinks.map((link) => {
                const titleText = lang === "en" ? link.titleEn : link.titleId;
                const descriptionText = lang === "en" ? link.descriptionEn : link.descriptionId;
                const ctaText = lang === "en" ? link.ctaEn : link.ctaId;
                return (
                  <a
                    key={link.id}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${titleText || link.platform} - ${ctaText}`}
                    className="group block rounded-xl p-1 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex items-start gap-2 sm:gap-3">
                      <div
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white shadow-md sm:h-10 sm:w-10",
                          socialLogoBackground(link.icon)
                        )}
                      >
                        <SocialLogo icon={link.icon} className="h-4 w-4 sm:h-5 sm:w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="mb-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                          {link.badgeText || link.platform}
                        </div>
                        <h3 className="line-clamp-1 text-xs font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
                          {titleText || link.platform}
                        </h3>
                        {descriptionText && (
                          <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted-foreground sm:text-[11px]">
                            {descriptionText}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-2 sm:mt-2.5">
                      <span className="text-[10px] font-medium text-muted-foreground sm:text-[11px]">
                        {link.handle}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[10px] font-semibold text-primary-foreground shadow-sm transition-all duration-150 group-hover:bg-primary/90 group-hover:gap-1.5 group-hover:shadow group-active:scale-95 sm:px-3 sm:text-[11px]">
                        <span>{ctaText || (lang === "en" ? "Visit" : "Kunjungi")}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </span>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex min-h-[168px] flex-col items-center justify-between py-2 sm:min-h-[176px]">
            <button
              type="button"
              aria-label={dragHandleAriaLabel}
              disabled={!draggable}
              onPointerDown={handlePointerDown}
              onKeyDown={handleDragKeyDown}
              className={cn(
                "flex h-7 w-8 items-center justify-center rounded-md text-muted-foreground touch-none sm:h-7 sm:w-8",
                draggable && "cursor-grab hover:bg-muted/70 hover:text-foreground active:cursor-grabbing",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
              )}
            >
              <GripVertical className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex flex-col items-center gap-1">
              {activeLinks.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  aria-label={`${lang === "en" ? "Open social panel" : "Buka panel sosial"} (${link.platform})`}
                  aria-expanded={isExpanded}
                  onClick={() => setIsExpanded(true)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg p-0 text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:w-8"
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-md",
                      socialLogoBackground(link.icon)
                    )}
                  >
                    <SocialLogo icon={link.icon} className="h-4 w-4" />
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label={expandAriaLabel}
              aria-expanded={isExpanded}
              onClick={() => setIsExpanded(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-transparent text-foreground transition-colors hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {dockSide === "right" ? (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </aside>
    </>
  );
}

export default FloatingCTA;
