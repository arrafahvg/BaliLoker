"use client";

import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { MessageSquareQuote, Star, ChevronLeft, ChevronRight, CheckCircle2, Building2, User } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import type { PublicTestimonial, TestimonialTag } from "@/types/database";

interface TestimonialsSectionProps {
  testimonials: PublicTestimonial[];
}

/** Card basis per breakpoint so ~3 fit per view on desktop, 2 on tablet, and 1 on mobile. */
const CARD_BASIS = "w-[88%] sm:w-[65%] md:w-[48%] lg:w-[32%] xl:w-[31%]";

export default function TestimonialsSection({ testimonials }: TestimonialsSectionProps) {
  const { t, lang } = useLang();
  const trackRef = useRef<HTMLDivElement>(null);
  const [selectedTag, setSelectedTag] = useState<"all" | TestimonialTag>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollFwd, setCanScrollFwd] = useState(false);

  // Filter testimonials based on selected tag
  const filtered = useMemo(() => {
    if (selectedTag === "all") return testimonials;
    return testimonials.filter((item) => item.tag === selectedTag);
  }, [testimonials, selectedTag]);

  const cardCount = filtered.length;
  const [pageCount, setPageCount] = useState(1);
  const [perView, setPerView] = useState(1);

  const stepPx = useCallback(() => {
    const el = trackRef.current;
    const first = el?.firstElementChild as HTMLElement | null;
    return first ? first.offsetWidth + 24 : 1;
  }, []);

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

  // Reset scroll position when filter changes
  useEffect(() => {
    if (trackRef.current) {
      trackRef.current.scrollTo({ left: 0, behavior: "smooth" });
    }
  }, [selectedTag]);

  const scrollToPage = (page: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: page * perView * stepPx(), behavior: "smooth" });
  };

  if (!testimonials || testimonials.length === 0) return null;

  return (
    <section className="relative isolate overflow-hidden border-t border-border/60 bg-gradient-to-b from-background via-secondary/15 to-background py-12 sm:py-16">
      <div className="container-page">
        {/* Section Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <MessageSquareQuote className="h-3.5 w-3.5" />
              {t("testimonials_badge")}
            </div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("testimonials_title")}
            </h2>
            <p className="max-w-xl text-sm text-muted-foreground sm:text-base">
              {t("testimonials_sub")}
            </p>
          </div>

          {/* Desktop Arrow Controls */}
          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => scrollToPage(activeIndex - 1)}
              disabled={!canScrollBack}
              aria-label={t("testimonials_prev")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-border disabled:hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollToPage(activeIndex + 1)}
              disabled={!canScrollFwd}
              aria-label={t("testimonials_next")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-border disabled:hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedTag("all")}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm",
              selectedTag === "all"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-card/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            {t("testimonials_filter_all")}
          </button>
          <button
            type="button"
            onClick={() => setSelectedTag("seeker")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm",
              selectedTag === "seeker"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-card/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <User className="h-3.5 w-3.5" />
            {t("testimonials_tag_seeker")}
          </button>
          <button
            type="button"
            onClick={() => setSelectedTag("employer")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm",
              selectedTag === "employer"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-card/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <Building2 className="h-3.5 w-3.5" />
            {t("testimonials_tag_employer")}
          </button>
        </div>

        {/* Scroll-snap Track */}
        <div
          ref={trackRef}
          role="region"
          aria-label={t("testimonials_title")}
          tabIndex={0}
          className={cn(
            "mx-0 sm:-mx-4 mt-6 flex snap-x snap-mandatory gap-6 overflow-x-auto px-6 pb-2 sm:px-4",
            "scroll-smooth rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
            "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          )}
        >
          {filtered.map((item) => {
            const role = lang === "en" && item.roleEn ? item.roleEn : item.roleId;
            const content = lang === "en" && item.contentEn ? item.contentEn : item.contentId;
            const initials = item.name
              .split(" ")
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase())
              .join("");

            return (
              <div key={item.id} className={cn("shrink-0 snap-start", CARD_BASIS)}>
                <div className="relative flex h-full flex-col justify-between rounded-2xl border border-border bg-card/90 p-6 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5">
                  {/* Decorative quote icon watermark */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute right-4 top-4 select-none font-serif text-5xl font-black leading-none text-primary/10"
                  >
                    “
                  </div>

                  <div>
                    {/* Top Row: Stars & Tag */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5" role="img" aria-label={`${item.rating} out of 5 stars`}>
                        {Array.from({ length: 5 }, (_, i) => (
                          <Star
                            key={i}
                            className={cn(
                              "h-4 w-4",
                              i < item.rating
                                ? "fill-amber-400 text-amber-400"
                                : "fill-muted text-muted"
                            )}
                          />
                        ))}
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase",
                          item.tag === "employer"
                            ? "border border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                            : "border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        )}
                      >
                        {item.tag === "employer" ? t("testimonials_tag_employer") : t("testimonials_tag_seeker")}
                      </span>
                    </div>

                    {/* Testimonial Quote */}
                    <p className="mt-4 text-sm leading-relaxed text-foreground/90 sm:text-base">
                      &ldquo;{content}&rdquo;
                    </p>
                  </div>

                  {/* Author Meta */}
                  <div className="mt-6 flex items-center gap-3 border-t border-border/50 pt-4">
                    {item.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.avatarUrl}
                        alt={item.name}
                        className="h-11 w-11 shrink-0 rounded-full object-cover border border-border"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-gradient-to-br from-primary/20 to-primary/5 font-heading text-sm font-bold text-primary">
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h4 className="truncate font-heading text-sm font-bold text-foreground sm:text-base">
                        {item.name}
                      </h4>
                      <p className="truncate text-xs text-muted-foreground">
                        {role}
                      </p>
                      {item.company && (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-xs font-medium text-primary">
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          <span className="truncate">{item.company}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Page Dots */}
        {pageCount > 1 && (
          <div className="mt-5 flex items-center justify-center gap-2">
            {Array.from({ length: pageCount }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => scrollToPage(i)}
                aria-label={t("testimonials_goto").replace("{n}", String(i + 1))}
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
