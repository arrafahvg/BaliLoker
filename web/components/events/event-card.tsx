"use client";

import Link from "next/link";
import Image from "next/image";
import { Calendar, MapPin, Building, ArrowRight, Tag, Check, Clock } from "lucide-react";
import { formatEventDateRange, isEventPast } from "@/lib/events/format";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n/context";
import type { PublicEvent } from "@/types/database";

interface EventCardProps {
  event: PublicEvent;
  compact?: boolean;
  /** Extra classes — the home page row uses this to equalise card heights. */
  className?: string;
}

const MONTHS: Record<"id" | "en", string[]> = {
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

export default function EventCard({ event, compact = false, className }: EventCardProps) {
  const { t, lang } = useLang();
  // Multi-day events collapse to "12 – 14 Oktober 2026" (migration 028);
  // single-day events keep the exact string they always had.
  const dateRangeFormatted = formatEventDateRange(event.event_date, event.end_date, lang);
  const isFree = event.price_type === "free" || Number(event.price_amount) === 0;
  // Judged by the LAST day of the run, so an event that started yesterday but
  // finishes tomorrow still reads as "Upcoming".
  const isPast = isEventPast(event.event_date, event.end_date);
  const isMultiDay = Boolean(event.end_date && event.end_date !== event.event_date);

  // Split date into day and month for date badge
  let day = "";
  let month = "";
  try {
    const parts = event.event_date.split("-");
    if (parts.length === 3) {
      day = String(Number(parts[2]));
      const mNum = Number(parts[1]);
      month = MONTHS[lang][mNum - 1] || "";
    }
  } catch {
    // fallback
  }

  // For a multi-day event the badge gains a small "s/d" (sampai / until) end
  // day, so the range is legible from the card image alone. Same month renders
  // as "12 – 14"; a month change falls back to the full "14 Nov".
  let endDay = "";
  if (isMultiDay && event.end_date) {
    const endParts = event.end_date.split("-");
    if (endParts.length === 3) {
      const endMonthNum = Number(endParts[1]);
      const sameMonth = endMonthNum === Number(event.event_date.split("-")[1]);
      endDay = sameMonth ? String(Number(endParts[2])) : `${Number(endParts[2])} ${MONTHS[lang][endMonthNum - 1] || ""}`;
    }
  }

  return (
    <article className={`group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg ${className ?? ""}`}>
      {/* Poster / Thumbnail Area */}
      <Link
        href={`/events/${event.slug}`}
        className={`relative w-full overflow-hidden bg-muted ${compact ? "aspect-[16/9]" : "aspect-[16/10]"}`}
      >
        {event.poster_url ? (
          // next/image with remotePatterns for Supabase: auto WebP/AVIF + resize.
          // eslint-disable-next-line @next/next/no-img-element
          <Image
            src={event.poster_url}
            alt={event.title}
            width={360}
            height={225}
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, 360px"
            unoptimized={event.poster_url.startsWith("http") && !event.poster_url.includes("supabase")}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-primary/10 via-card to-secondary p-4 text-center">
            <Calendar className="h-10 w-10 text-primary/60 mb-2" />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {event.category || t("event_card_fallback")}
            </span>
          </div>
        )}

        {/* Date Badge Overlay */}
        {day && month && (
          <div className="absolute top-3 left-3 flex flex-col items-center justify-center rounded-xl border border-black/10 bg-background/95 backdrop-blur-md px-2.5 py-1.5 shadow-md">
            <span className="text-xs font-bold leading-none text-primary uppercase">
              {month}
            </span>
            <span className="text-lg font-black leading-tight text-foreground">
              {day}
            </span>
            {/* Multi-day range (migration 028): the closing day sits under the
                opening one so a 3-day fair does not read as a single date. */}
            {endDay && (
              <span className="text-[10px] font-semibold leading-tight text-muted-foreground">
                {lang === "en" ? "until" : "s/d"} {endDay}
              </span>
            )}
          </div>
        )}

        {/* Price Badge Overlay */}
        <div className="absolute top-3 right-3">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold shadow-sm backdrop-blur-md ${
              isFree
                ? "bg-emerald-600/90 text-white"
                : "bg-background/90 text-foreground border border-border"
            }`}
          >
            {isFree ? t("event_free_badge") : `Rp ${Number(event.price_amount).toLocaleString("id-ID")}`}
          </span>
        </div>
      </Link>

      {/* Card Body */}
      <div className={`flex flex-1 flex-col ${compact ? "p-4" : "p-5"}`}>
        <div className="mb-2 flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
            <Tag className="h-3 w-3 text-muted-foreground" />
            {event.category || t("event_category_fallback")}
          </span>
          {/* WCAG AA (a11y): the "Unggulan" badge below previously read
              `text-amber-600 dark:text-amber-400`, which failed contrast.
              On the light card, `amber-600` measured 2.95:1; and because
              Tailwind v4 maps `dark:` to `prefers-color-scheme: dark` while
              this app ships no dark theme (`--card` stays white), the `dark:`
              branch rendered `amber-400` on white at 1.54:1 — the reported
              1.59:1. `#855b00` measures 5.56:1 on the `bg-amber-500/10`
              composite (#fef5e7) and 6.01:1 on the white card, in both
              color-scheme branches, so a single fixed color is correct. */}
          {event.featured && (
            <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-[#855b00]">
              {t("featured_badge")}
            </span>
          )}
          {/* Per-card status indicator. The public listings are one continuous
              stream now, so "upcoming" vs "already held" is shown here rather
              than by splitting the list into two sections.
              Colors are not `text-muted-foreground`: that is 3.69:1 on
              `bg-secondary` (oklch 0.5 0.02 210 on oklch 0.96 0.01 220), below
              the 4.5:1 AA bar for this 11px label. `slate-700` on `slate-100`
              measures 9.45:1, and emerald-700 on emerald-500/10 measures 4.99:1. */}
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold",
              isPast ? "bg-slate-100 text-slate-700" : "bg-emerald-500/10 text-emerald-700"
            )}
          >
            {isPast ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
            {isPast ? t("event_status_past") : t("event_status_upcoming")}
          </span>
        </div>

        <h3
          className={`font-heading font-bold text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors ${
            compact ? "text-sm sm:text-base" : "text-base sm:text-lg"
          }`}
        >
          <Link href={`/events/${event.slug}`} className="focus:outline-none focus:underline">
            {event.title}
          </Link>
        </h3>

        {event.summary && (
          <p className="mt-2 text-xs sm:text-sm text-muted-foreground line-clamp-2 leading-relaxed">
            {event.summary}
          </p>
        )}

        {/* Metadata Details */}
        <div className="mt-4 pt-3 border-t border-border/70 space-y-1.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 truncate">
            <Building className="h-3.5 w-3.5 text-primary shrink-0" />
            <span className="truncate font-medium text-foreground">{event.organizer}</span>
          </div>
          <div className="flex items-center gap-2 truncate">
            <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
            <span className="truncate">{event.location}</span>
          </div>
          <div className="flex items-center gap-2 truncate">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span>
              {dateRangeFormatted}
              {event.start_time ? ` · ${event.start_time}` : ""}
            </span>
          </div>
        </div>

        {/* Action Link */}
        <div className="mt-auto pt-4 flex items-center justify-between">
          <Link
            href={`/events/${event.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary group-hover:underline"
          >
            {t("event_view_detail")}
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </article>
  );
}
