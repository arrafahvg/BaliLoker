"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import ArticleCard from "@/components/articles/article-card";
import { useLang } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import type { ArticleSummary } from "@/types/database";

interface HomeArticlesSectionProps {
  articles: ArticleSummary[];
}

/** Card basis per breakpoint, so ~3 fit per view on desktop, 2 on tablet, and 1 on mobile. */
const CARD_BASIS = "w-[86%] sm:w-[60%] md:w-[44%] lg:w-[31%] xl:w-[27%]";

/**
 * Homepage articles section: a single horizontally scrollable row of article cards,
 * swipeable on touch, with a "Lihat Semua Artikel" card pinned as the last slide.
 * Matches the native scroll-snap track design of the Events and Testimonials sections.
 */
export default function HomeArticlesSection({ articles }: HomeArticlesSectionProps) {
  const { t } = useLang();
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollFwd, setCanScrollFwd] = useState(false);

  // +1 for the trailing "view all" card.
  const cardCount = articles.length + 1;
  const [pageCount, setPageCount] = useState(1);
  const [perView, setPerView] = useState(1);

  /** Distance to one card, matching the gap-6 (24px) in the track below. */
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

  const scrollToPage = (page: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: page * perView * stepPx(), behavior: "smooth" });
  };

  // Hide the whole section when there are no articles
  if (!articles || articles.length === 0) return null;

  return (
    <section className="border-t border-border/60 bg-secondary/15 py-12 sm:py-16">
      <div className="container-page">
        {/* Section Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <BookOpen className="h-3.5 w-3.5" />
              {t("home_articles_badge")}
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {t("home_articles_title")}
            </h2>
            <p className="text-sm text-muted-foreground max-w-xl">{t("home_articles_sub")}</p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => scrollToPage(activeIndex - 1)}
              disabled={!canScrollBack}
              aria-label={t("articles_prev")}
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-border disabled:hover:text-foreground sm:inline-flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollToPage(activeIndex + 1)}
              disabled={!canScrollFwd}
              aria-label={t("articles_next")}
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-40 disabled:hover:border-border disabled:hover:text-foreground sm:inline-flex"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <Link
              href="/artikel"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              {t("articles_view_all")}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>

        {/* Horizontal scroll-snap track */}
        <div
          ref={trackRef}
          role="group"
          aria-label={t("home_articles_title")}
          tabIndex={0}
          className={cn(
            "mx-0 sm:-mx-4 flex snap-x snap-mandatory gap-6 overflow-x-auto px-6 pb-2 sm:px-4",
            "scroll-smooth rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
            "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          )}
        >
          {articles.map((article) => (
            <div key={article.id} className={cn("shrink-0 snap-start", CARD_BASIS)}>
              <ArticleCard article={article} className="h-full" />
            </div>
          ))}

          {/* Trailing "view all" card */}
          <div className={cn("shrink-0 snap-start", CARD_BASIS)}>
            <Link
              href="/artikel"
              className="group flex h-full min-h-[340px] flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-6 text-center transition-colors hover:border-primary hover:bg-primary/10 shadow-sm"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary group-hover:scale-110 transition-transform">
                <BookOpen className="h-6 w-6" />
              </div>
              <span className="font-heading text-base font-bold text-foreground">
                {t("articles_view_all")}
              </span>
              <span className="text-xs text-muted-foreground max-w-[200px] leading-relaxed">
                {t("home_articles_show_all_sub")}
              </span>
              <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary group-hover:gap-1.5 transition-all">
                {t("articles_view_all")}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </div>
        </div>

        {/* Page dots indicator */}
        {pageCount > 1 && (
          <div className="mt-6 flex items-center justify-center gap-2">
            {Array.from({ length: pageCount }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => scrollToPage(i)}
                aria-label={t("articles_goto_slide").replace("{n}", String(i + 1))}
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
