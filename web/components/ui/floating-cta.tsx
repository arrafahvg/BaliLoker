"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, ExternalLink, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FloatingCTAProps {
  id?: string;
  title: string;
  description?: string;
  ctaText?: string;
  href: string;
  handle?: string;
  badgeText?: string;
  icon?: React.ReactNode;
  draggable?: boolean;
  persistPosition?: boolean;
  storageKey?: string;
  collapseAriaLabel?: string;
  dragHandleAriaLabel?: string;
  expandAriaLabel?: string;
  dragAnnouncement?: string;
  className?: string;
}

interface StoredPanelPosition {
  top: number;
  version: 2;
}

const DEFAULT_STORAGE_KEY = "balikerja:floating-instagram-cta:panel-position";
const DESKTOP_BOTTOM_CLEARANCE = 16;
const MOBILE_BOTTOM_CLEARANCE = 80;
const HEADER_CLEARANCE = 8;
const FALLBACK_HEADER_HEIGHT = 64;

export function FloatingCTA({
  id = "balikerja-floating-cta",
  title,
  description,
  ctaText = "Follow us",
  href,
  handle,
  badgeText = "Instagram",
  icon,
  draggable = true,
  persistPosition = true,
  storageKey = DEFAULT_STORAGE_KEY,
  collapseAriaLabel = "Collapse Instagram widget",
  dragHandleAriaLabel = "Drag vertically to move widget",
  expandAriaLabel = "Expand Instagram widget",
  dragAnnouncement = "Widget moved to {position} pixels from the top",
  className,
}: FloatingCTAProps) {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const [top, setTop] = React.useState(FALLBACK_HEADER_HEIGHT + HEADER_CLEARANCE);
  const [maxHeight, setMaxHeight] = React.useState<number>();
  const [announcement, setAnnouncement] = React.useState("");
  const widgetRef = React.useRef<HTMLElement>(null);
  const currentTopRef = React.useRef(top);
  const startPointerYRef = React.useRef(0);
  const startTopRef = React.useRef(top);
  const isDraggingRef = React.useRef(false);

  const getBounds = React.useCallback(() => {
    const header = document.querySelector("header");
    const headerBottom = header?.getBoundingClientRect().bottom ?? FALLBACK_HEADER_HEIGHT;
    const minTop = Math.max(
      FALLBACK_HEADER_HEIGHT + HEADER_CLEARANCE,
      headerBottom + HEADER_CLEARANCE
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

  const persistTop = React.useCallback(
    (value: number) => {
      if (!persistPosition) return;
      try {
        const payload: StoredPanelPosition = { top: value, version: 2 };
        window.localStorage.setItem(storageKey, JSON.stringify(payload));
      } catch {
        // Storage may be unavailable in private browsing or restricted contexts.
      }
    },
    [persistPosition, storageKey]
  );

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
      try {
        const storedValue = window.localStorage.getItem(storageKey);
        if (storedValue) {
          const parsed = JSON.parse(storedValue) as Partial<StoredPanelPosition>;
          if (parsed.version === 2 && typeof parsed.top === "number" && Number.isFinite(parsed.top)) {
            nextTop = parsed.top;
          } else {
            nextTop = minTop;
          }
        }
      } catch {
        nextTop = minTop;
      }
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
      persistTop(nextTop);
    });
    resizeObserver.observe(widget);
    return () => resizeObserver.disconnect();
  }, [getBounds, isExpanded, persistTop, setClampedTop]);

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggable || (event.button !== 0 && event.pointerType === "mouse")) return;

    const dragHandle = event.currentTarget;
    startPointerYRef.current = event.clientY;
    startTopRef.current = currentTopRef.current;
    isDraggingRef.current = false;
    dragHandle.setPointerCapture(event.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaY = moveEvent.clientY - startPointerYRef.current;
      if (!isDraggingRef.current && Math.abs(deltaY) > 5) {
        isDraggingRef.current = true;
        setIsDragging(true);
      }
      if (isDraggingRef.current) setClampedTop(startTopRef.current + deltaY);
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);

      if (isDraggingRef.current) {
        const nextTop = currentTopRef.current;
        setIsDragging(false);
        isDraggingRef.current = false;
        persistTop(nextTop);
        setAnnouncement(dragAnnouncement.replace("{position}", String(Math.round(nextTop))));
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
    if (delta === 0) return;
    event.preventDefault();
    const nextTop = setClampedTop(currentTopRef.current + delta);
    persistTop(nextTop);
    setAnnouncement(dragAnnouncement.replace("{position}", String(Math.round(nextTop))));
  };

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
          "fixed right-0 z-40 overflow-y-auto overscroll-contain select-none",
          "max-w-[calc(100vw-12px)] border border-r-0 border-border/80 bg-card/95 shadow-xl shadow-black/10 backdrop-blur-md",
          "transition-[width,top,border-radius,box-shadow] duration-300 ease-out motion-reduce:transition-none",
          isExpanded
            ? "w-[min(320px,calc(100vw-40px))] sm:w-[min(410px,calc(100vw-12px))] rounded-l-2xl"
            : "w-[56px] min-[640px]:w-[72px] rounded-l-2xl",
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
                  {badgeText}
                </span>
              </div>
              <button
                type="button"
                aria-label={collapseAriaLabel}
                aria-expanded={isExpanded}
                onClick={() => setIsExpanded(false)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:w-8"
              >
                <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              </button>
            </div>

            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${title} - ${ctaText}`}
              className="group block rounded-xl p-1 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-start gap-2 sm:gap-3">
                {icon ? (
                  <div className="shrink-0">{icon}</div>
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] text-white shadow-md shadow-[#dc2743]/20 sm:h-10 sm:w-10">
                    <span className="text-xs font-bold">IG</span>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="line-clamp-1 text-xs font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
                    {title}
                  </h3>
                  {description && (
                    <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted-foreground sm:text-[11px]">
                      {description}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-2 sm:mt-2.5">
                <span className="text-[10px] font-medium text-muted-foreground sm:text-[11px]">{handle}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[10px] font-semibold text-primary-foreground shadow-sm transition-all duration-150 group-hover:bg-primary/90 group-hover:gap-1.5 group-hover:shadow group-active:scale-95 sm:px-3 sm:text-[11px]">
                  <span>{ctaText}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </span>
              </div>
            </a>
          </div>
        ) : (
          <div className="flex min-h-[168px] flex-col items-center justify-between py-2 sm:min-h-[220px] sm:py-3">
            <button
              type="button"
              aria-label={dragHandleAriaLabel}
              disabled={!draggable}
              onPointerDown={handlePointerDown}
              onKeyDown={handleDragKeyDown}
              className={cn(
                "flex h-7 w-8 items-center justify-center rounded-md text-muted-foreground touch-none sm:h-8 sm:w-9",
                draggable && "cursor-grab hover:bg-muted/70 hover:text-foreground active:cursor-grabbing",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
              )}
            >
              <GripVertical className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={expandAriaLabel}
              aria-expanded={isExpanded}
              onClick={() => setIsExpanded(true)}
              className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-xl px-1.5 text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3 sm:px-2"
            >
              {icon ?? (
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] text-xs font-bold text-white shadow-md shadow-[#dc2743]/20 sm:h-10 sm:w-10">
                  IG
                </div>
              )}
              <span className="rotate-180 text-[11px] font-bold tracking-wide [writing-mode:vertical-rl] sm:text-xs">
                Bali Kerja
              </span>
            </button>
            <button
              type="button"
              aria-label={expandAriaLabel}
              aria-expanded={isExpanded}
              onClick={() => setIsExpanded(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-9 sm:w-9"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </button>
          </div>
        )}
      </aside>
    </>
  );
}

export default FloatingCTA;
