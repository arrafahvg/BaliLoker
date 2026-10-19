"use client";

import * as React from "react";
import { X, GripVertical, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

export type DockEdge =
  | "bottom-right"
  | "bottom-left"
  | "top-right"
  | "top-left"
  | "left"
  | "right"
  | "top"
  | "bottom";

export interface StoredDockPosition {
  edge: DockEdge;
  relativeOffset: number; // 0 to 1, representing ratio along the selected edge
  version: 1;
}

export interface FloatingCTAProps {
  id?: string;
  title: string;
  description?: string;
  ctaText?: string;
  href: string;
  handle?: string;
  badgeText?: string;
  icon?: React.ReactNode;
  position?: DockEdge;
  draggable?: boolean;
  edgeSnap?: boolean;
  persistPosition?: boolean;
  storageKey?: string;
  showCloseButton?: boolean;
  closeAriaLabel?: string;
  dragHandleAriaLabel?: string;
  edgeMargin?: number;
  bottomOffsetMobile?: number;
  className?: string;
  onDismiss?: () => void;
}

const DEFAULT_STORAGE_KEY = "balikerja:floating-instagram-cta:position";
const CORNER_THRESHOLD = 72; // Distance threshold in px to snap directly to a corner

/**
 * Calculates docked coordinates and relative offset for a given edge or coordinate.
 */
function calculateDockCoordinates(
  edge: DockEdge,
  relativeOffset: number,
  viewportWidth: number,
  viewportHeight: number,
  widgetWidth: number,
  widgetHeight: number,
  marginLeft: number,
  marginRight: number,
  marginTop: number,
  marginBottom: number
): { x: number; y: number } {
  const minX = marginLeft;
  const maxX = Math.max(minX, viewportWidth - widgetWidth - marginRight);
  const minY = marginTop;
  const maxY = Math.max(minY, viewportHeight - widgetHeight - marginBottom);

  const clampedOffset = Math.max(0, Math.min(1, relativeOffset));

  switch (edge) {
    case "top-left":
      return { x: minX, y: minY };
    case "top-right":
      return { x: maxX, y: minY };
    case "bottom-left":
      return { x: minX, y: maxY };
    case "bottom-right":
      return { x: maxX, y: maxY };
    case "left":
      return { x: minX, y: minY + clampedOffset * (maxY - minY) };
    case "right":
      return { x: maxX, y: minY + clampedOffset * (maxY - minY) };
    case "top":
      return { x: minX + clampedOffset * (maxX - minX), y: minY };
    case "bottom":
      return { x: minX + clampedOffset * (maxX - minX), y: maxY };
    default:
      return { x: maxX, y: maxY };
  }
}

/**
 * Determines the nearest edge or corner based on release coordinates.
 */
function findNearestDock(
  currentX: number,
  currentY: number,
  viewportWidth: number,
  viewportHeight: number,
  widgetWidth: number,
  widgetHeight: number,
  marginLeft: number,
  marginRight: number,
  marginTop: number,
  marginBottom: number
): { edge: DockEdge; relativeOffset: number; x: number; y: number } {
  const minX = marginLeft;
  const maxX = Math.max(minX, viewportWidth - widgetWidth - marginRight);
  const minY = marginTop;
  const maxY = Math.max(minY, viewportHeight - widgetHeight - marginBottom);

  // Distances to horizontal & vertical boundaries
  const distLeft = Math.abs(currentX - minX);
  const distRight = Math.abs(currentX - maxX);
  const distTop = Math.abs(currentY - minY);
  const distBottom = Math.abs(currentY - maxY);

  // Check if close to a corner
  const nearLeft = distLeft < CORNER_THRESHOLD;
  const nearRight = distRight < CORNER_THRESHOLD;
  const nearTop = distTop < CORNER_THRESHOLD;
  const nearBottom = distBottom < CORNER_THRESHOLD;

  if (nearLeft && nearTop) {
    return { edge: "top-left", relativeOffset: 0, x: minX, y: minY };
  }
  if (nearRight && nearTop) {
    return { edge: "top-right", relativeOffset: 0, x: maxX, y: minY };
  }
  if (nearLeft && nearBottom) {
    return { edge: "bottom-left", relativeOffset: 0, x: minX, y: maxY };
  }
  if (nearRight && nearBottom) {
    return { edge: "bottom-right", relativeOffset: 0, x: maxX, y: maxY };
  }

  // Find single nearest edge
  const minDistance = Math.min(distLeft, distRight, distTop, distBottom);

  if (minDistance === distLeft) {
    const clampedY = Math.max(minY, Math.min(maxY, currentY));
    const offset = maxY > minY ? (clampedY - minY) / (maxY - minY) : 0;
    return { edge: "left", relativeOffset: offset, x: minX, y: clampedY };
  }
  if (minDistance === distRight) {
    const clampedY = Math.max(minY, Math.min(maxY, currentY));
    const offset = maxY > minY ? (clampedY - minY) / (maxY - minY) : 0;
    return { edge: "right", relativeOffset: offset, x: maxX, y: clampedY };
  }
  if (minDistance === distTop) {
    const clampedX = Math.max(minX, Math.min(maxX, currentX));
    const offset = maxX > minX ? (clampedX - minX) / (maxX - minX) : 0;
    return { edge: "top", relativeOffset: offset, x: clampedX, y: minY };
  }

  // Default to bottom edge
  const clampedX = Math.max(minX, Math.min(maxX, currentX));
  const offset = maxX > minX ? (clampedX - minX) / (maxX - minX) : 0;
  return { edge: "bottom", relativeOffset: offset, x: clampedX, y: maxY };
}

export function FloatingCTA({
  id = "balikerja-floating-cta",
  title,
  description,
  ctaText = "Follow us",
  href,
  handle,
  badgeText,
  icon,
  position = "bottom-right",
  draggable = true,
  edgeSnap = true,
  persistPosition = true,
  storageKey = DEFAULT_STORAGE_KEY,
  showCloseButton = true,
  closeAriaLabel = "Close",
  dragHandleAriaLabel = "Drag to reposition widget",
  edgeMargin = 16,
  bottomOffsetMobile = 80,
  className,
  onDismiss,
}: FloatingCTAProps) {
  const [isDismissed, setIsDismissed] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const [coords, setCoords] = React.useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dockState, setDockState] = React.useState<{ edge: DockEdge; relativeOffset: number }>({
    edge: position,
    relativeOffset: 0,
  });
  const [announcement, setAnnouncement] = React.useState<string>("");

  const widgetRef = React.useRef<HTMLDivElement>(null);
  const startPointerRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const startCoordsRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isDraggingRef = React.useRef(false);
  const didDragRef = React.useRef(false);
  const currentCoordsRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Compute margins considering mobile bottom nav
  const getMargins = React.useCallback(() => {
    if (typeof window === "undefined") {
      return { left: edgeMargin, right: edgeMargin, top: edgeMargin, bottom: edgeMargin };
    }
    const isMobile = window.innerWidth < 768;
    return {
      left: Math.max(12, edgeMargin),
      right: Math.max(12, edgeMargin),
      top: Math.max(12, edgeMargin),
      bottom: isMobile ? bottomOffsetMobile : edgeMargin,
    };
  }, [edgeMargin, bottomOffsetMobile]);

  // Read stored dock position or calculate initial dock position
  React.useEffect(() => {
    setMounted(true);

    let initialEdge: DockEdge = position;
    let initialOffset = 0;

    if (persistPosition && typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (
            parsed &&
            typeof parsed.edge === "string" &&
            [
              "bottom-right",
              "bottom-left",
              "top-right",
              "top-left",
              "left",
              "right",
              "top",
              "bottom",
            ].includes(parsed.edge)
          ) {
            initialEdge = parsed.edge as DockEdge;
            initialOffset =
              typeof parsed.relativeOffset === "number" && !isNaN(parsed.relativeOffset)
                ? parsed.relativeOffset
                : 0;
          }
        }
      } catch {
        // Fallback gracefully on storage access errors (private mode, quota, etc.)
      }
    }

    setDockState({ edge: initialEdge, relativeOffset: initialOffset });

    // Calculate initial pixel coordinates
    const widget = widgetRef.current;
    const w = widget ? widget.offsetWidth : 280;
    const h = widget ? widget.offsetHeight : 140;
    const margins = getMargins();

    const computed = calculateDockCoordinates(
      initialEdge,
      initialOffset,
      window.innerWidth,
      window.innerHeight,
      w,
      h,
      margins.left,
      margins.right,
      margins.top,
      margins.bottom
    );

    setCoords(computed);
    currentCoordsRef.current = computed;
  }, [position, persistPosition, storageKey, getMargins]);

  // Recalculate position on window resize or orientation change
  React.useEffect(() => {
    if (!mounted) return;

    const handleResize = () => {
      const widget = widgetRef.current;
      const w = widget ? widget.offsetWidth : 280;
      const h = widget ? widget.offsetHeight : 140;
      const margins = getMargins();

      const computed = calculateDockCoordinates(
        dockState.edge,
        dockState.relativeOffset,
        window.innerWidth,
        window.innerHeight,
        w,
        h,
        margins.left,
        margins.right,
        margins.top,
        margins.bottom
      );

      setCoords(computed);
      currentCoordsRef.current = computed;
    };

    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("orientationchange", handleResize, { passive: true });
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
    };
  }, [mounted, dockState, getMargins]);

  // Pointer dragging handler
  const handlePointerDown = (e: React.PointerEvent) => {
    if (!draggable) return;

    // Do not initiate drag if close button or any element with data-no-drag is clicked
    const target = e.target as HTMLElement | null;
    if (target?.closest("[data-no-drag]")) {
      return;
    }

    // Only handle primary pointer (left mouse button / single finger touch)
    if (e.button !== 0 && e.pointerType === "mouse") {
      return;
    }

    startPointerRef.current = { x: e.clientX, y: e.clientY };
    startCoordsRef.current = { ...currentCoordsRef.current };
    isDraggingRef.current = false;
    didDragRef.current = false;

    const widget = widgetRef.current;
    if (widget) {
      try {
        widget.setPointerCapture(e.pointerId);
      } catch {
        // Safe fallback if capture fails
      }
    }

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startPointerRef.current.x;
      const dy = moveEvent.clientY - startPointerRef.current.y;
      const dist = Math.hypot(dx, dy);

      if (!isDraggingRef.current && dist > 5) {
        isDraggingRef.current = true;
        didDragRef.current = true;
        setIsDragging(true);
      }

      if (isDraggingRef.current) {
        const margins = getMargins();
        const widgetWidth = widgetRef.current?.offsetWidth || 280;
        const widgetHeight = widgetRef.current?.offsetHeight || 140;

        const minX = margins.left;
        const maxX = Math.max(minX, window.innerWidth - widgetWidth - margins.right);
        const minY = margins.top;
        const maxY = Math.max(minY, window.innerHeight - widgetHeight - margins.bottom);

        // Allow subtle elastic resistance outside bounds during drag, clamped safely
        const rawX = startCoordsRef.current.x + dx;
        const rawY = startCoordsRef.current.y + dy;

        const nextX = Math.max(minX - 12, Math.min(maxX + 12, rawX));
        const nextY = Math.max(minY - 12, Math.min(maxY + 12, rawY));

        currentCoordsRef.current = { x: nextX, y: nextY };
        setCoords({ x: nextX, y: nextY });
      }
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);

      if (widget) {
        try {
          if (widget.hasPointerCapture(upEvent.pointerId)) {
            widget.releasePointerCapture(upEvent.pointerId);
          }
        } catch {
          // Ignore release errors
        }
      }

      if (isDraggingRef.current) {
        setIsDragging(false);
        isDraggingRef.current = false;

        if (edgeSnap) {
          const margins = getMargins();
          const widgetWidth = widgetRef.current?.offsetWidth || 280;
          const widgetHeight = widgetRef.current?.offsetHeight || 140;

          const snapped = findNearestDock(
            currentCoordsRef.current.x,
            currentCoordsRef.current.y,
            window.innerWidth,
            window.innerHeight,
            widgetWidth,
            widgetHeight,
            margins.left,
            margins.right,
            margins.top,
            margins.bottom
          );

          setCoords({ x: snapped.x, y: snapped.y });
          currentCoordsRef.current = { x: snapped.x, y: snapped.y };
          setDockState({ edge: snapped.edge, relativeOffset: snapped.relativeOffset });

          if (persistPosition) {
            try {
              const payload: StoredDockPosition = {
                edge: snapped.edge,
                relativeOffset: snapped.relativeOffset,
                version: 1,
              };
              localStorage.setItem(storageKey, JSON.stringify(payload));
            } catch {
              // Ignore storage write issues
            }
          }
        }

        // Prevent accidental link triggers right after dragging
        setTimeout(() => {
          didDragRef.current = false;
        }, 120);
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  };

  // Keyboard navigation for repositioning
  const handleKeyDown = (e: React.KeyboardEvent) => {
    let targetEdge: DockEdge | null = null;
    switch (e.key) {
      case "ArrowLeft":
        targetEdge = "left";
        break;
      case "ArrowRight":
        targetEdge = "right";
        break;
      case "ArrowUp":
        targetEdge = "top";
        break;
      case "ArrowDown":
        targetEdge = "bottom";
        break;
      default:
        return;
    }

    e.preventDefault();
    const margins = getMargins();
    const widgetWidth = widgetRef.current?.offsetWidth || 280;
    const widgetHeight = widgetRef.current?.offsetHeight || 140;

    const computed = calculateDockCoordinates(
      targetEdge,
      0.5,
      window.innerWidth,
      window.innerHeight,
      widgetWidth,
      widgetHeight,
      margins.left,
      margins.right,
      margins.top,
      margins.bottom
    );

    setCoords(computed);
    currentCoordsRef.current = computed;
    setDockState({ edge: targetEdge, relativeOffset: 0.5 });
    setAnnouncement(`Widget docked to ${targetEdge}`);

    if (persistPosition) {
      try {
        const payload: StoredDockPosition = {
          edge: targetEdge,
          relativeOffset: 0.5,
          version: 1,
        };
        localStorage.setItem(storageKey, JSON.stringify(payload));
      } catch {
        // Ignore storage write issues
      }
    }
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDismissed(true);
    onDismiss?.();
  };

  const handleLinkClick = (e: React.MouseEvent) => {
    if (didDragRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  if (isDismissed) {
    return null;
  }

  return (
    <>
      {/* Screen reader polite announcement for keyboard dock movement */}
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
        onPointerDown={handlePointerDown}
        style={{
          transform: mounted
            ? `translate3d(${coords.x}px, ${coords.y}px, 0)`
            : undefined,
          // Initial fallback position before hydration
          right: !mounted ? `${edgeMargin}px` : undefined,
          bottom: !mounted ? `${edgeMargin}px` : undefined,
          touchAction: draggable ? "none" : "auto",
        }}
        className={cn(
          "fixed top-0 left-0 z-40 select-none",
          "w-[290px] sm:w-[320px] max-w-[calc(100vw-24px)]",
          "rounded-2xl border border-border/80 bg-card/95 p-3.5 shadow-xl shadow-black/10 backdrop-blur-md",
          "transition-[box-shadow,opacity]",
          isDragging ? "shadow-2xl shadow-black/20 ring-2 ring-primary/40 cursor-grabbing" : "hover:shadow-2xl hover:shadow-black/15",
          // Smooth snapping animation when not dragging; instant tracking during drag
          isDragging
            ? "transition-none"
            : "transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
          className
        )}
      >
        {/* Top Header / Grip & Close Row */}
        <div className="flex items-center justify-between gap-2 pb-2">
          {draggable ? (
            <div
              role="button"
              tabIndex={0}
              aria-label={dragHandleAriaLabel}
              onKeyDown={handleKeyDown}
              className={cn(
                "group flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground",
                "cursor-grab active:cursor-grabbing hover:bg-muted/70 hover:text-foreground",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              )}
            >
              <GripVertical className="h-3.5 w-3.5 text-muted-foreground/70 group-hover:text-foreground" />
              {badgeText ? (
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  {badgeText}
                </span>
              ) : (
                <span className="text-[10px] tracking-wide uppercase opacity-75">
                  BaliKerja
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-600">
              {badgeText || "BaliKerja"}
            </div>
          )}

          {showCloseButton && (
            <button
              type="button"
              data-no-drag
              onClick={handleDismiss}
              onPointerDown={(e) => e.stopPropagation()}
              aria-label={closeAriaLabel}
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition-colors",
                "hover:bg-muted hover:text-foreground active:scale-95",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              )}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Content & Action Area */}
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleLinkClick}
          aria-label={`${title} - ${ctaText}`}
          className={cn(
            "group block rounded-xl p-1 transition-colors hover:bg-muted/40",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          )}
        >
          <div className="flex items-start gap-3">
            {/* Visual Icon Badge */}
            {icon ? (
              <div className="shrink-0">{icon}</div>
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] text-white shadow-md shadow-[#dc2743]/20">
                <span className="text-xs font-bold">IG</span>
              </div>
            )}

            {/* Typography */}
            <div className="min-w-0 flex-1">
              <h3 className="text-xs font-bold tracking-tight text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                {title}
              </h3>
              {description && (
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground line-clamp-2">
                  {description}
                </p>
              )}
            </div>
          </div>

          {/* Bottom Action Strip */}
          <div className="mt-2.5 flex items-center justify-between border-t border-border/50 pt-2">
            {handle ? (
              <span className="text-[11px] font-medium text-muted-foreground">
                {handle}
              </span>
            ) : (
              <span />
            )}

            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground shadow-sm",
                "transition-all duration-150 group-hover:bg-primary/90 group-hover:gap-1.5 group-hover:shadow group-active:scale-95"
              )}
            >
              <span>{ctaText}</span>
              <ExternalLink className="h-3 w-3" />
            </span>
          </div>
        </a>
      </aside>
    </>
  );
}

export default FloatingCTA;
