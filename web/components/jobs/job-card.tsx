"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin, Briefcase, Globe, LayoutGrid, Wallet, Clock, MessageCircle, Share2, Check } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { formatIDR } from "@/data/seed";
import { formatPostedTime, cn } from "@/lib/utils";
import { copyText } from "@/lib/short-link";
import { LogoImage } from "@/components/ui/logo-image";
import { categoryIcon } from "@/lib/category-icons";
import type { Job } from "@/types";
import { jobTitles } from "@/lib/job-titles";

function TierBadge({ tier, prominent = false }: { tier: Job["tier"]; prominent?: boolean }) {
  if (tier === "premium") {
    return (
      <span
        className={cn(
          "rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm",
          prominent && "px-2.5 py-1 text-[11px] shadow-md ring-1 ring-amber-300/70"
        )}
      >
        PREMIUM
      </span>
    );
  }
  if (tier === "featured") {
    return (
      <span
        className={cn(
          "rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground",
          prominent && "bg-gradient-to-r from-emerald-500 to-emerald-600 px-2.5 py-1 text-[11px] text-white shadow-md ring-1 ring-emerald-300/70"
        )}
      >
        FEATURED
      </span>
    );
  }
  return null;
}

export default function JobCard({ job, className, featured = false }: { job: Job; className?: string; featured?: boolean }) {
  const { t, lang } = useLang();
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  /**
   * Share URL, resolved lazily inside the click handler. Reading `window` while
   * rendering throws during SSR — which made Next bail out of server rendering
   * for every job card (the HTML carried no job links at all).
   */
  const shareUrl = () =>
    typeof window === "undefined" ? `/jobs/${job.slug}` : `${window.location.origin}/jobs/${job.slug}`;

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const jobUrl = shareUrl();
    try {
      if (navigator.share) {
        await navigator.share({ title: job.title, text: `${job.title} — ${job.company}`, url: jobUrl });
      } else {
        const ok = await copyText(jobUrl);
        if (ok) {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        const ok = await copyText(jobUrl);
        if (ok) {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }
      }
    }
  };

  const salary =
    job.salaryVisible && job.salaryMin
      ? `${formatIDR(job.salaryMin)}${job.salaryMax ? " – " + formatIDR(job.salaryMax) : ""}${t("per_month")}`
      : job.salaryMin
        ? t("negotiable")
        : t("not_specified");

  const waText = encodeURIComponent(
    lang === "id"
      ? `Halo, saya tertarik dengan lowongan ${job.title} di ${job.company}. Saya ingin melamar posisi tersebut.`
      : `Hello, I'm interested in the ${job.title} position at ${job.company}. I'd like to apply.`
  );
  const waLink = job.applyMethods.whatsapp ? `https://wa.me/${job.applyMethods.whatsapp}?text=${waText}` : null;

  // Multi-role posting (migration 025): lead with the primary title and only
  // hint how many other roles the same posting fills — "Cook dan 4 posisi
  // lain". The detail page expands every role, so the card stays compact.
  const titles = jobTitles(job);
  const extraCount = titles.length - 1;
  const titleLabel =
    extraCount > 0
      ? `${titles[0]} ${t(extraCount === 1 ? "more_positions_one" : "more_positions_many").replace("{n}", String(extraCount))}`
      : titles[0];

  return (
    <Link
      href={`/jobs/${job.slug}`}
      className={cn(
        "group relative flex min-w-0 w-full flex-col rounded-2xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 sm:p-5",
        job.tier === "premium" && "border-amber-300/60 bg-amber-50/40",
        job.tier === "featured" && "border-primary/30 bg-primary/[0.03]",
        // Homepage "Lowongan Unggulan" section (Task 2B): distinct premium look —
        // subtle brand border, elevated resting shadow, stronger hover lift.
        featured && (job.tier === "premium"
          ? "shadow-md shadow-amber-500/10 hover:-translate-y-1 hover:shadow-xl hover:shadow-amber-500/15"
          : "border-primary/20 shadow-md shadow-primary/10 hover:-translate-y-1 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/15"),
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border bg-secondary">
          <LogoImage src={job.logo} alt={job.company} name={job.company} icon={categoryIcon(job.categorySlug)} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <TierBadge tier={job.tier} prominent={featured} />
          </div>
          {/* Multi-role posting (migration 025): primary title + count of the
              other roles; the detail page lists every role in full. */}
          <h3 className="mt-1 line-clamp-2 font-heading text-base font-bold leading-tight text-foreground group-hover:text-primary">
            {titleLabel}
          </h3>
          <p className="truncate text-sm text-muted-foreground">{job.company}</p>
        </div>
        {waLink && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              window.open(waLink!, "_blank", "noopener,noreferrer");
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#25D366]/10 text-[#25D366] transition-colors hover:bg-[#25D366] hover:text-white"
            aria-label={t("quick_apply")}
            title={t("quick_apply")}
          >
            <MessageCircle className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={handleShare}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground transition-colors hover:bg-primary hover:text-white"
          aria-label={t(copied ? "copied" : "share")}
          title={t(copied ? "copied" : "share")}
        >
          {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5" />
          {job.area ? `${job.area}, ` : ""}
          {job.regency}
          {job.locationIds && job.locationIds.length > 1
            ? ` +${job.locationIds.length - 1}`
            : ""}
          {expanded && job.locationNames && job.locationNames.length > 1 && (
            <>
              <br />
              {job.locationNames
                .slice(1)
                .map((name, i) => (
                  <span key={`loc-${i}`} className="ml-6 text-[10px]">
                    • {name}
                  </span>
                ))}
            </>
          )}
        </span>
        {job.type && (
          <span className="inline-flex items-center gap-1 cursor-pointer select-none" onClick={() => setExpanded(!expanded)}>
            <Briefcase className="h-3.5 w-3.5" />
            {job.typeIds && job.typeIds.length > 1
              ? `${job.type} +${job.typeIds.length - 1}`
              : job.type}
            {expanded && job.typeNames && job.typeNames.length > 1 && (
              <>
                <br />
                {job.typeNames
                  .slice(1)
                  .map((name, i) => (
                    <span key={`type-${i}`} className="ml-6 text-[10px]">
                      • {name}
                    </span>
                  ))}
              </>
            )}
          </span>
        )}
        {job.workMode && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
              job.workMode === "remote" && "bg-primary/10 text-primary",
              job.workMode === "hybrid" && "bg-amber-500/10 text-amber-700",
              job.workMode === "onsite" && "bg-secondary text-muted-foreground"
            )}
          >
            <Globe className="h-3 w-3" /> {t(job.workMode)}
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <LayoutGrid className="h-3.5 w-3.5" /> {job.category}
        </span>
        <span className="inline-flex items-center gap-1">
          <Wallet className="h-3.5 w-3.5" /> {salary}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
          <Clock className="h-3 w-3" /> {t("posted")} {formatPostedTime(job.publishedAt, job.publishedDaysAgo, lang)}
        </span>
        <span className="text-xs font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">
          {t("apply")} →
        </span>
      </div>
    </Link>
  );
}