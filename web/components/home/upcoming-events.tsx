"use client";

import { useState } from "react";
import Link from "next/link";
import { Calendar, ArrowRight, History } from "lucide-react";
import EventCard from "@/components/events/event-card";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n/context";
import type { PublicEvent } from "@/types/database";

interface HomeEventsSectionProps {
  /** Upcoming events, soonest first. */
  upcoming: PublicEvent[];
  /** Most recent past events, newest first. */
  past: PublicEvent[];
}

/**
 * Homepage events section: upcoming events first, then recently-held ones.
 *
 * Why progressive disclosure instead of a carousel: the combined list tops out
 * at six cards, i.e. a single "next" step. The full WAI-ARIA carousel pattern
 * (slide pickers, `aria-roledescription`, rotation pause/stop) is heavy for that
 * and adds real WCAG risk — auto-rotating slides break non-pointer interaction
 * unless every focus/hover/rotation rule is implemented. Revealing the rest with
 * an explicit button keeps every card in the DOM, is keyboard- and
 * screen-reader-friendly for free, and needs no `aria-live` announcements.
 */
export default function HomeEventsSection({ upcoming, past }: HomeEventsSectionProps) {
  const { t } = useLang();
  const [showPast, setShowPast] = useState(false);

  const hasUpcoming = upcoming.length > 0;
  const hasPast = past.length > 0;

  // Hide the whole section when there is nothing to show.
  if (!hasUpcoming && !hasPast) return null;

  // Upcoming first; past events only join the grid once the user asks for them.
  // When there are no upcoming events the past ones are already the main content.
  const visible = hasUpcoming ? upcoming : past;
  const extra = hasUpcoming && !showPast ? past : [];

  return (
    <section className="border-t border-border/60 bg-secondary/20 py-12 sm:py-16">
      <div className="container-page">
        {/* Section Header */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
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

          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline group self-start sm:self-auto"
          >
            {t("events_view_all")}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        {/* Cards Grid */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}

          {extra.map((event) => (
            <EventCard key={event.id} event={event} compact />
          ))}

          {/* Trailing "view all" tile. Rendered once everything is revealed so it
              always reads as the last stop instead of competing with the cards. */}
          {(!hasUpcoming || showPast) && (
            <Link
              href="/events"
              className="group flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-6 text-center transition-colors hover:border-primary hover:bg-primary/10"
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
          )}
        </div>

        {/* Progressive-disclosure control revealing the past-events archive. */}
        {hasUpcoming && hasPast && (
          <div className="mt-7 flex flex-col items-center">
            {showPast ? (
              <Button asChild variant="outline">
                <Link href="/events" className="inline-flex items-center gap-2">
                  <History className="h-4 w-4" />
                  {t("events_view_all")}
                </Link>
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setShowPast(true)}>
                <History className="h-4 w-4" />
                {t("home_events_show_past")}
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
