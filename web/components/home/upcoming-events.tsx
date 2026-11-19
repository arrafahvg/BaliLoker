"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Calendar, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import EventCard from "@/components/events/event-card";
import { useLang } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import type { PublicEvent } from "@/types/database";

interface HomeEventsSectionProps {
  /**
   * Published events in one date-agnostic stream — no upcoming/past split.
   * The caller caps this (5 on the home page); the row simply scrolls.
   */
  events: PublicEvent[];
}

/** Card basis per breakpoint, so ~3 fit per view on desktop and 1 on mobile. */
const CARD_BASIS = "w-[86%] sm:w-[60%] md:w-[44%] lg:w-[31%] xl:w-[27%]";

/**
 * Homepage events section: a single horizontally scrollable row of event cards,
 * swipeable on touch, with a "Lihat Semua Acara" card pinned as the last slide.
 *
 * Why a native scroll-snap row rather than a JS carousel: the browser already
 * gives us momentum swiping, trackpad scrolling, keyboard arrow-key scrolling
 * and snap alignment for free, and every card stays in the DOM and in the tab
 * order. A scripted carousel would have to reimplement all of that and would
 * need the full WAI-ARIA carousel pattern (slide pickers, `aria-roledescription`,
 * rotation pause/stop) to stay accessible — real WCAG 2.2.2 risk for no gain.
 * The only state here is which dot is active, derived from `scrollLeft`.
 */
export default function HomeEventsSection({ events }: HomeEventsSectionProps) {
  const { t } = useLang();
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollFwd, setCanScrollFwd] = useState(false);

  // +1 for the trailing "view all" card.
  const cardCount = events.length + 1;
  const [pageCount, setPageCount] = useState(1);
  const [perView, setPerView] = useState(1);

  /** Distance to one card, matching the `gap-6` (24px) in the track below. */
  const stepPx = useCallback(() => {
    const el = trackRef.current;
    const first = el?.firstElementChild as HTMLElement | null;
    return first ? first.offsetWidth + 24 : 1;
  }, []);

  /**
   * Recompute dot + arrow state from the live scroll position.
   *
   * The dots count SWIPE STOPS, not cards: one stop shows `perView` cards at
   * once, so a 6-card row at 3-up is 2 dots, not 6. Both values are measured
   * from the DOM because the per-view count changes with the responsive card
   * width (`CARD_BASIS`), and again on every resize.
   */
  const syncScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;

    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollBack(el.scrollLeft > 4);
    setCanScrollFwd(el.scrollLeft < maxScroll - 4);

    const step = stepPx();
    const visible = Math.max(1, Math.round(el.clientWidth / step));
    setPerView(visible);
    setPageCount(Math.max(1, Math.ceil(cardCount / visible)));

    // Map the scroll offset onto a card index, then onto the page holding it.
    const cardIndex = Math.round(el.scrollLeft / step);
    const page = Math.floor(cardIndex / visible);
    setActiveIndex(Math.max(0, Math.min(Math.ceil(cardCount / visible) - 1, page)));
  }, [cardCount, stepPx]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    syncScrollState();
    el.addEventListener("scroll", syncScrollState, { passive: true });
    window.addEventListener("resize", syncScrollState);
    return () => {
      el.removeEventListener("scroll", syncScrollState);
      window.removeEventListener("resize", syncScrollState);
    };
  }, [syncScrollState]);

  /** Jump to a page (one dot) or step one page left/right from the arrows. */
  const scrollToPage = (page: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: page * perView * stepPx(), behavior: "smooth" });
  };

  // Hide the whole section when there is nothing to show.
  if (events.length === 0) return null;

  return (
    <section className="border-t border-border/60 bg-secondary/20 py-12 sm:py-16">
      <div className="container-page">
        {/* Section Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Calendar className="h-3.5 w-3.5" />
              {t("home_events_badge")}
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {t("home_events_title")}
            </h2>
            <p className="text-sm text-muted-foreground max-w-xl">{t("home_events_sub")}</p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {/* Arrow controls: a desktop convenience only — the row is fully
                usable without them (native swipe, trackpad, arrow keys). */}
            <button
              type="button"
              onClick={() => scrollToPage(activeIndex - 1)}
              disabled={!canScrollBack}
              aria-label={t("events_prev")}
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-border disabled:hover:text-foreground sm:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollToPage(activeIndex + 1)}
              disabled={!canScrollFwd}
              aria-label={t("events_next")}
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-border disabled:hover:text-foreground sm:inline-flex"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <Link
              href="/events"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              {t("events_view_all")}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>

        {/* Horizontal scroll-snap track.
            `tabIndex={0}` makes the overflow region keyboard-reachable, which is
            otherwise a WCAG 2.1.1 failure for anyone not using a pointer. */}
        <div
          ref={trackRef}
          role="group"
          aria-label={t("home_events_title")}
          tabIndex={0}
          className={cn(
            "mx-0 sm:-mx-4 flex snap-x snap-mandatory gap-6 overflow-x-auto px-6 pb-2 sm:px-4",
            "scroll-smooth rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
            "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          )}
        >
          {events.map((event) => (
            <div key={event.id} className={cn("shrink-0 snap-start", CARD_BASIS)}>
              <EventCard event={event} className="h-full" />
            </div>
          ))}

          {/* Trailing "view all" card — always the last slide, per the design
              reference. Stretched to the row height so it lines up. */}
          <div className={cn("shrink-0 snap-start", CARD_BASIS)}>
            <Link
              href="/events"
              className="group flex h-full min-h-[320px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-6 text-center transition-colors hover:border-primary hover:bg-primary/10"
            >
              <Calendar className="h-8 w-8 text-primary" />
              <span className="font-heading text-base font-bold text-foreground">
                {t("events_view_all")}
              </span>
              <span className="text-xs text-muted-foreground">{t("home_events_show_all_sub")}</span>
              <span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                {t("view_all")}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </div>
        </div>

        {/* Page dots — one per swipe stop, not per card. Hidden when the whole
            row already fits (no scrolling possible), since a single dot that
            can never change would just be noise. */}
        {pageCount > 1 && (
          <div className="mt-5 flex items-center justify-center gap-2">
            {Array.from({ length: pageCount }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => scrollToPage(i)}
                aria-label={t("events_goto_slide").replace("{n}", String(i + 1))}
                aria-current={i === activeIndex}
                className={cn(
                  "h-2 rounded-full transition-all",
                  i === activeIndex ? "w-6 bg-primary" : "w-2 bg-border hover:bg-primary/50"
                )}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
