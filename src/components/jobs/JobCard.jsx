import React from "react";
import { Link } from "react-router-dom";
import { MapPin, Briefcase, Wallet, Clock, MessageCircle, Share2 } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { formatIDR } from "@/data/mockData";
import { formatPostedTime } from "@/utils";
import { useToast } from "@/components/ui/use-toast";
import { Image } from "@/components/ui/image";
import { cn } from "@/lib/utils";

function Badge({ tier }) {
  if (tier === "premium") {
    return <span className="rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">PREMIUM</span>;
  }
  if (tier === "featured") {
    return <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground">FEATURED</span>;
  }
  return null;
}

export default function JobCard({ job, className }) {
  const { t, lang } = useLang();
  const { toast } = useToast();

  const salary = job.salaryVisible && job.salaryMin
    ? `${formatIDR(job.salaryMin)}${job.salaryMax ? " – " + formatIDR(job.salaryMax) : ""}${t("per_month")}`
    : job.salaryMin
    ? t("negotiable")
    : t("not_specified");

  const jobUrl = `${window.location.origin}/jobs/${job.slug}`;

  const handleShare = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      if (navigator.share) {
        await navigator.share({ title: job.title, text: `${job.title} — ${job.company}`, url: jobUrl });
      } else {
        await navigator.clipboard.writeText(jobUrl);
        toast({ description: t("link_copied") });
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        try {
          await navigator.clipboard.writeText(jobUrl);
          toast({ description: t("link_copied") });
        } catch {
          window.open(jobUrl, "_blank", "noopener,noreferrer");
        }
      }
    }
  };

  const waText = encodeURIComponent(
    lang === "id"
      ? `Halo, saya tertarik dengan lowongan ${job.title} di ${job.company}. Saya ingin melamar posisi tersebut.`
      : `Hello, I'm interested in the ${job.title} position at ${job.company}. I'd like to apply.`
  );
  const waLink = job.applyMethods?.whatsapp ? `https://wa.me/${job.applyMethods.whatsapp}?text=${waText}` : null;

  return (
    <Link
      to={`/jobs/${job.slug}`}
      className={cn(
        "group relative flex flex-col rounded-2xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 sm:p-5",
        job.tier === "premium" && "border-amber-300/60 bg-amber-50/40",
        job.tier === "featured" && "border-primary/30 bg-primary/[0.03]",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border bg-secondary">
          {job.logo ? (
            <Image src={job.logo} alt={job.company} className="h-full w-full" fittingType="fill" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm font-bold text-muted-foreground">
              {job.company.slice(0, 2).toUpperCase()}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Badge tier={job.tier} />
            <span className="text-[11px] text-muted-foreground">{job.type}</span>
          </div>
          <h3 className="mt-1 truncate font-heading text-base font-bold leading-tight text-foreground group-hover:text-primary">
            {job.title}
          </h3>
          <p className="truncate text-sm text-muted-foreground">{job.company}</p>
        </div>
        {waLink && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              window.open(waLink, "_blank", "noopener,noreferrer");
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
          aria-label={t("share_job")}
          title={t("share_job")}
        >
          <Share2 className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5" /> {job.area ? `${job.area}, ` : ""}{job.regency}
        </span>
        <span className="inline-flex items-center gap-1">
          <Briefcase className="h-3.5 w-3.5" /> {job.category}
        </span>
        <span className="inline-flex items-center gap-1">
          <Wallet className="h-3.5 w-3.5" /> {salary}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
          <Clock className="h-3 w-3" /> {t("posted")} {formatPostedTime(job, lang)}
        </span>
        <span className="text-xs font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">
          {t("apply")} →
        </span>
      </div>
    </Link>
  );
}