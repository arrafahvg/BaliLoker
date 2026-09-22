"use client";

import Link from "next/link";
import { Calendar, ArrowRight } from "lucide-react";
import EventCard from "@/components/events/event-card";
import { useLang } from "@/lib/i18n/context";
import type { PublicEvent } from "@/types/database";

interface UpcomingEventsSectionProps {
  events: PublicEvent[];
}

/**
 * Homepage section displaying upcoming event cards.
 * CRITICAL RULE: When there are no upcoming events, this section completely
 * returns null (hides itself from the DOM).
 */
export default function UpcomingEventsSection({ events }: UpcomingEventsSectionProps) {
  const { t } = useLang();

  if (!events || events.length === 0) {
    return null;
  }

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
            <p className="text-sm text-muted-foreground max-w-xl">
              {t("home_events_sub")}
            </p>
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
          {events.slice(0, 3).map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      </div>
    </section>
  );
}
