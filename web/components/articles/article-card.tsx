"use client";

import Link from "next/link";
import Image from "next/image";
import { Calendar, Clock, ArrowRight, BookOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import ShareButton from "@/components/articles/share-button";
import { absoluteUrl } from "@/lib/seo";
import type { ArticleSummary } from "@/types/database";

interface ArticleCardProps {
  article: ArticleSummary;
  isHero?: boolean;
  className?: string;
}

export default function ArticleCard({ article, isHero = false, className = "" }: ArticleCardProps) {
  const formattedDate = article.published_at
    ? new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(article.published_at))
    : null;

  const articleUrl = absoluteUrl(`/artikel/${article.slug}`);

  if (isHero) {
    return (
      <article className={`group relative overflow-hidden rounded-2xl border border-border/80 bg-card/90 shadow-sm transition-all duration-300 hover:border-primary/40 hover:shadow-md ${className}`}>
        <div className="grid gap-6 md:grid-cols-12 md:items-center">
          {/* Cover Image Container */}
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted/40 md:col-span-7 md:h-full md:min-h-[340px]">
            {article.cover_image_url ? (
              <Image
                src={article.cover_image_url}
                alt={article.cover_image_alt || article.title}
                fill
                priority
                className="object-cover transition-transform duration-500 group-hover:scale-105"
                sizes="(max-width: 768px) 100vw, 55vw"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5 text-primary/40">
                <BookOpen className="h-16 w-16 stroke-[1.5]" />
              </div>
            )}
            <div className="absolute left-4 top-4">
              <Badge className="bg-primary/95 text-primary-foreground shadow-sm font-semibold backdrop-blur-sm">
                {article.category}
              </Badge>
            </div>
          </div>

          {/* Details */}
          <div className="flex flex-col justify-between p-6 md:col-span-5 md:py-8 md:pl-2 md:pr-8">
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                {formattedDate && (
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formattedDate}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {article.reading_time_minutes} menit baca
                </span>
              </div>

              <h2 className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl lg:text-3xl group-hover:text-primary transition-colors line-clamp-3">
                <Link href={`/artikel/${article.slug}`}>
                  {article.title}
                </Link>
              </h2>

              {article.excerpt && (
                <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed">
                  {article.excerpt}
                </p>
              )}
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-border/50 pt-4 text-xs">
              <span className="font-medium text-foreground/80">
                Oleh {article.author_name}
              </span>
              <div className="flex items-center gap-2">
                <ShareButton url={articleUrl} title={article.title} size="sm" />
                <Link
                  href={`/artikel/${article.slug}`}
                  className="inline-flex items-center gap-1 font-semibold text-primary group-hover:gap-1.5 transition-all"
                >
                  Baca Selengkapnya
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className={`group flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card/90 shadow-sm transition-all duration-300 hover:border-primary/40 hover:shadow-md ${className}`}>
      {/* Cover Image */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted/40">
        {article.cover_image_url ? (
          <Image
            src={article.cover_image_url}
            alt={article.cover_image_alt || article.title}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5 text-primary/40">
            <BookOpen className="h-12 w-12 stroke-[1.5]" />
          </div>
        )}
        <div className="absolute left-3 top-3">
          <Badge variant="secondary" className="bg-background/90 text-foreground font-semibold shadow-sm backdrop-blur-sm text-xs">
            {article.category}
          </Badge>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div className="space-y-2.5">
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            {formattedDate && (
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formattedDate}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {article.reading_time_minutes} mnt baca
            </span>
          </div>

          <h3 className="font-heading text-lg font-bold tracking-tight text-foreground group-hover:text-primary transition-colors line-clamp-2">
            <Link href={`/artikel/${article.slug}`}>
              {article.title}
            </Link>
          </h3>

          {article.excerpt && (
            <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 leading-relaxed">
              {article.excerpt}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border/50 pt-3 text-xs">
          <span className="text-muted-foreground font-medium">
            {article.author_name}
          </span>
          <div className="flex items-center gap-2">
            <ShareButton url={articleUrl} title={article.title} size="sm" />
            <Link
              href={`/artikel/${article.slug}`}
              className="inline-flex items-center gap-1 font-semibold text-primary group-hover:gap-1.5 transition-all"
            >
              Baca
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
