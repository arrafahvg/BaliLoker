"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  MapPin,
  Building,
  ExternalLink,
  ChevronRight,
  Share2,
  Check,
  ZoomIn,
  MessageCircle,
  Tag,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import { RichHtml } from "@/components/ui/rich-html";
import { formatEventDate, formatEventDateRange, isRichHtml } from "@/lib/events/format";
import { useLang } from "@/lib/i18n/context";
import type { PublicEvent } from "@/types/database";

interface EventDetailViewProps {
  event: PublicEvent;
}

export default function EventDetailView({ event }: EventDetailViewProps) {
  const { t, lang } = useLang();
  const [posterOpen, setPosterOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const formattedDate = formatEventDate(event.event_date, lang);
  // Multi-day events read "12 – 14 Oktober 2026" (migration 028); a
  // single-day event falls back to the plain formatted start date.
  const isMultiDay = Boolean(event.end_date && event.end_date !== event.event_date);
  const formattedDateRange = isMultiDay
    ? formatEventDateRange(event.event_date, event.end_date, lang)
    : formattedDate;
  const isFree = event.price_type === "free" || Number(event.price_amount) === 0;

  const currentUrl = typeof window !== "undefined" ? window.location.href : "";

  const handleCopyLink = async () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // ignore
      }
    }
  };

  const waShareUrl = `https://wa.me/?text=${encodeURIComponent(
    t("event_share_msg")
      .replace("{title}", event.title)
      // The range string, so a multi-day event is shared with both bounds.
      .replace("{date}", isMultiDay ? formattedDateRange : formattedDate)
      .replace("{location}", event.location)
      .replace("{url}", currentUrl)
  )}`;

  const mapsUrl = (event.maps_url || "").trim() || null;

  return (
    <div className="container-page py-6 sm:py-10 space-y-8">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
        <Link href="/" className="hover:text-foreground transition-colors">
          {t("nav_home")}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <Link href="/events" className="hover:text-foreground transition-colors">
          {t("event_detail_breadcrumb")}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-foreground font-medium truncate max-w-[240px]">
          {event.title}
        </span>
      </nav>

      {/* Editorial Header */}
      <header className="space-y-4 max-w-4xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            <Tag className="h-3 w-3" />
            {event.category || t("event_category_fallback")}
          </span>
          {event.featured && (
            // WCAG AA (a11y): was `text-amber-600`, which measured 2.95:1 on the
            // amber tint and 2.89:1 on the badge's hover surface. `#855b00`
            // measures 5.56:1 / 5.46:1. Matches the event card's featured badge.
            <Badge variant="secondary" className="border-amber-500/20 bg-amber-500/10 text-[#855b00]">
              {t("featured_badge")}
            </Badge>
          )}
          <span className="text-xs text-muted-foreground">
            {t("event_published_by")}
          </span>
        </div>

        <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-foreground tracking-tight leading-tight break-words">
          {event.title}
        </h1>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-muted-foreground border-b border-border/70 pb-4">
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <Building className="h-4 w-4 text-primary shrink-0" />
            <span>{event.organizer}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-primary shrink-0" />
            <span>{formattedDateRange}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-primary shrink-0" />
            <span>{event.location}</span>
          </div>
        </div>
      </header>

      {/* Main Grid Layout: Article Content vs Sticky Action Sidebar */}
      <div className="grid gap-8 lg:grid-cols-[1fr_360px] items-start min-w-0">
        {/* Main Editorial Column */}
        <div className="space-y-8 min-w-0">
          {/* Event Poster / Flyer */}
          {event.poster_url && (
            <div className="space-y-2">
              <div
                onClick={() => setPosterOpen(true)}
                className="group relative cursor-zoom-in overflow-hidden rounded-2xl border border-border bg-black/5 dark:bg-black/40 shadow-sm transition-all hover:border-primary/50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={event.poster_url}
                  alt={`${t("view_poster")} ${event.title}`}
                  className="mx-auto max-h-[560px] w-auto max-w-full rounded-xl object-contain transition-transform duration-200 group-hover:scale-[1.01]"
                />
                <div className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-lg bg-black/75 px-3 py-1.5 text-xs font-semibold text-white shadow-md backdrop-blur-sm group-hover:bg-primary transition-colors">
                  <ZoomIn className="h-3.5 w-3.5" />
                  {t("event_view_full_poster")}
                </div>
              </div>
              <p className="text-[11px] text-center text-muted-foreground">
                {t("event_poster_hint")}
              </p>
            </div>
          )}

          {/* Article / News Body */}
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-6 shadow-sm">
            <h2 className="font-heading text-lg sm:text-xl font-bold text-foreground border-b border-border pb-3">
              {t("event_about")}
            </h2>

            {event.summary && (
              <p className="text-base font-medium leading-relaxed text-foreground bg-secondary/30 p-4 rounded-xl border border-border/60">
                {event.summary}
              </p>
            )}

            {/* Main article body — rich HTML authored in the admin editor and
                sanitized at save time, with a plain-text fallback for events
                created before rich editing existed. */}
            <div className="break-words">
              {isRichHtml(event.content) ? (
                <RichHtml html={event.content} />
              ) : (
                <p className="whitespace-pre-line text-sm sm:text-base leading-relaxed text-foreground/90">
                  {event.content}
                </p>
              )}
            </div>
          </div>

          {/* Location & Venue Details Card */}
          <div className="rounded-2xl border border-border bg-card p-6 space-y-3 shadow-sm">
            <h3 className="font-heading text-base font-bold text-foreground flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              {t("event_location_title")}
            </h3>
            <p className="text-sm font-semibold text-foreground">{event.location}</p>
            {event.location_address && (
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {event.location_address}
              </p>
            )}
            {/* Optional Maps link (migration 024): only rendered when the admin
                explicitly set a Google Maps URL. Online events ("Online via
                Zoom") show no button instead of a bogus auto-generated search. */}
            {mapsUrl ? (
              <div className="pt-2">
                <Button variant="outline" size="sm" asChild className="gap-1.5 text-xs">
                  <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" />
                    {t("event_open_maps")}
                  </a>
                </Button>
              </div>
            ) : null}
          </div>

          {/* Organizer Disclaimer & Free Submission Banner */}
          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 text-xs text-muted-foreground space-y-2">
            <div className="flex items-center gap-2 text-foreground font-semibold">
              <AlertCircle className="h-4 w-4 text-primary shrink-0" />
              <span>{t("event_organizer_note_title")}</span>
            </div>
            <p className="leading-relaxed">
              {t("event_organizer_note").replace("{organizer}", event.organizer)}
            </p>
          </div>
        </div>

        {/* Sticky Sidebar Column */}
        <aside className="space-y-6 lg:sticky lg:top-20 min-w-0">
          {/* Registration / Action Box */}
          <div className="rounded-3xl border-2 border-primary/20 bg-card p-6 shadow-md space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {t("event_ticket_title")}
              </span>
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-extrabold ${
                  isFree
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-primary/10 text-primary"
                }`}
              >
                {isFree ? t("event_ticket_free") : `Rp ${Number(event.price_amount).toLocaleString("id-ID")}`}
              </span>
            </div>

            {/* Registration Primary Action Button */}
            {event.registration_url ? (
              <Button
                asChild
                size="lg"
                className="w-full font-bold shadow-md hover:shadow-lg transition-all gap-2 text-base"
              >
                <a href={event.registration_url} target="_blank" rel="noopener noreferrer">
                  {t("event_register_now")}
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            ) : (
              <Button size="lg" disabled className="w-full text-sm">
                {t("event_register_offline")}
              </Button>
            )}

            {/* Registration Instruction note */}
            {event.registration_info && (
              <div className="rounded-xl bg-secondary/50 p-3.5 text-xs text-foreground space-y-1">
                <span className="font-semibold text-muted-foreground block text-[11px] uppercase tracking-wider">
                  {t("event_register_contact")}
                </span>
                <p className="leading-relaxed whitespace-pre-line">{event.registration_info}</p>
              </div>
            )}

            {/* Summary Specification List */}
            <div className="space-y-3 pt-2 text-xs border-t border-border">
              <div className="flex items-start gap-2.5">
                <Calendar className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-foreground block">{t("event_date_label")}</span>
                  <span className="text-muted-foreground">{formattedDateRange}</span>
                  {/* Multi-day events get an explicit "until" line so the closing
                      day is unambiguous even though the header shows a range. */}
                  {isMultiDay && (
                    <span className="block text-xs text-muted-foreground">
                      {lang === "en" ? "until" : "sampai"} {formatEventDate(event.end_date!, lang)}
                    </span>
                  )}
                </div>
              </div>

              {(event.start_time || event.end_time) && (
                <div className="flex items-start gap-2.5">
                  <Clock className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-foreground block">{t("event_schedule")}</span>
                    <span className="text-muted-foreground">
                      {event.start_time}
                      {event.end_time ? ` – ${event.end_time}` : ""}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-foreground block">{t("event_location")}</span>
                  <span className="text-muted-foreground">{event.location}</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Building className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-foreground block">{t("event_organizer")}</span>
                  <span className="text-muted-foreground">{event.organizer}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Social Share Card */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-sm">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Share2 className="h-3.5 w-3.5" />
              {t("event_share_title")}
            </h4>

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                asChild
                className="gap-1.5 text-xs text-[#25D366] hover:text-[#20bd5a]"
              >
                <a href={waShareUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </a>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyLink}
                className="gap-1.5 text-xs"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Share2 className="h-4 w-4" />}
                {copied ? t("copied") : t("event_copy_link")}
              </Button>
            </div>
          </div>

          {/* Submit Free Event Box */}
          <div className="rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-secondary p-5 space-y-3 text-center">
            <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </div>
            <h4 className="text-sm font-bold text-foreground">
              {t("event_own_event_title")}
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t("event_own_event_sub")}
            </p>
            <Button asChild size="sm" variant="default" className="w-full text-xs font-semibold">
              <a
                href={`https://wa.me/628996461000?text=${encodeURIComponent(t("cta_wa_msg"))}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("event_contact_admin")}
              </a>
            </Button>
          </div>
        </aside>
      </div>

      {/* Poster Lightbox Dialog */}
      {event.poster_url && (
        <Dialog
          open={posterOpen}
          onOpenChange={setPosterOpen}
          className="max-w-4xl border-white/10 bg-neutral-950/95 p-2 sm:p-3"
        >
          <DialogCloseButton onClose={() => setPosterOpen(false)} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={event.poster_url}
            alt={`${t("event_view_full_poster")} ${event.title}`}
            className="mx-auto max-h-[85vh] w-auto max-w-full rounded-lg object-contain"
          />
        </Dialog>
      )}
    </div>
  );
}
