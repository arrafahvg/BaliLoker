"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Briefcase, Wallet, Clock, Calendar, GraduationCap, Users, Globe,
  Mail, MessageCircle, ExternalLink, Building2, Share2, ArrowLeft, FileText,
  ChevronDown, Image as PosterIcon, Loader2, Maximize2, Heart,
} from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { formatIDR } from "@/data/seed";
import { waLink } from "@/lib/apply";
import { LogoImage } from "@/components/ui/logo-image";
import { categoryIcon } from "@/lib/category-icons";
import { Button } from "@/components/ui/button";
import JobCard from "./job-card";
import ReportJob from "./report-job";
import ApplyWebDialog from "./apply-web-dialog";
import { RichContent } from "@/components/ui/rich-content";
import { formatPostedTime, companySlug } from "@/lib/utils";
import { copyText } from "@/lib/short-link";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import type { Job } from "@/types";
import { jobTitles } from "@/lib/job-titles";

function DetailRow({
  icon: Icon,
  label,
  value,
  onClick,
  expandable = false,
  expanded = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  onClick?: () => void;
  expandable?: boolean;
  expanded?: boolean;
}) {
  const valueRef = useRef<HTMLParagraphElement>(null);
  const [clippable, setClippable] = useState(false);
  const [open, setOpen] = useState(false);

  // The row is only tappable when the value is actually clipped to one line
  // (narrow mobile cards). Measured against the rendered element so it stays
  // correct across breakpoints and font/layout settle.
  useEffect(() => {
    const el = valueRef.current;
    if (!el) return;
    const check = () => setClippable(el.scrollWidth > el.clientWidth + 1);
    check();
    const raf = requestAnimationFrame(check);
    window.addEventListener("resize", check);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", check);
    };
  }, [value]);

  return (
    <div
      className={`flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors ${
        (clippable || expandable) ? "cursor-pointer select-none hover:bg-accent/40 active:bg-accent/60" : ""
      }`}
      onClick={
        onClick
          ? () => onClick()
          : clippable
          ? () => setOpen((v) => !v)
          : undefined
      }
      role={clippable ? "button" : undefined}
      aria-expanded={clippable ? open : expandable ? expanded : undefined}
      aria-label={
        clippable || expandable
          ? open || expanded
            ? label
            : `${label}: ${value}`
          : undefined
      }
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p
            ref={valueRef}
            className={`text-sm font-semibold leading-snug text-foreground transition-all duration-200 ${
              open || expanded ? "break-words" : "truncate"
            }`}
          >
            {value}
          </p>
        </div>
        {(clippable || expandable) && (
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ${
              (open || expanded) ? "rotate-180" : ""
            }`}
          />
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children?: React.ReactNode[] | null }) {
  if (!children || children.length === 0) return null;
  return (
    <div>
      <h2 className="mb-2 font-heading text-lg font-bold text-foreground">{title}</h2>
      <ul className="space-y-1.5 text-sm text-muted-foreground">
        {children.map((item, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
            <span className="min-w-0 break-words">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function JobDetailView({
  job,
  relatedJobs,
  closed = false,
  preview = false,
  returnUrl,
}: {
  job: Job;
  relatedJobs: Job[];
  closed?: boolean;
  /**
   * Admin preview of a job that is not published yet.
   *
   * The page is rendered with the PUBLIC layout (same components, same CSS) so
   * the moderator sees exactly what a seeker will see — but every action that
   * would touch a live listing is disabled: applying, reporting, sharing and
   * the related-jobs block.
   */
  preview?: boolean;
    returnUrl?: string;
}) {
  const { t, lang } = useLang();
  const router = useRouter();
  const [applyOpen, setApplyOpen] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);
  const [posterLoaded, setPosterLoaded] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("bk:saved-jobs");
      const ids: string[] = raw ? JSON.parse(raw) : [];
      setSaved(ids.includes(job.id));
    } catch {
      setSaved(false);
    }
  }, [job.id]);

  const applyWeb = job.applyMethods?.web === true;
  const posterUrl = job.posterUrl ?? "";

  const salary =
    job.salaryVisible && job.salaryMin
      ? `${formatIDR(job.salaryMin)}${job.salaryMax ? " – " + formatIDR(job.salaryMax) : ""}${t("per_month")}`
      : job.salaryMin
        ? t("negotiable")
        : t("not_specified");

  const wa = waLink(job, lang);
  const mailLink = job.applyMethods?.email ? `mailto:${job.applyMethods.email}?subject=${encodeURIComponent("Lamaran: " + job.title)}` : null;
  const urlLink = job.applyMethods?.url || null;

  const related = relatedJobs.filter((j) => j.id !== job.id).slice(0, 3);

  const locationLine =
    job.locationNames && job.locationNames.length > 0
      ? job.locationNames.join(" • ")
      : [job.area, job.regency].filter(Boolean).join(", ");
  const typeLine =
    job.typeNames && job.typeNames.length > 0
      ? job.typeNames.join(" • ")
      : job.type;

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: job.title, text: `${job.title} — ${job.company}`, url: window.location.href });
      } else {
        await copyText(window.location.href);
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        await copyText(window.location.href);
      }
    }
  };

  const toggleSave = () => {
    try {
      const raw = window.localStorage.getItem("bk:saved-jobs");
      const ids: string[] = raw ? JSON.parse(raw) : [];
      const next = saved ? ids.filter((id) => id !== job.id) : [...ids, job.id];
      window.localStorage.setItem("bk:saved-jobs", JSON.stringify(next));
      setSaved(!saved);
    } catch {
      /* private-mode / disabled storage — keep the button silent */
    }
  };

  const handleApplyNow = () => {
    if (preview || closed) return;
    if (applyWeb) {
      setApplyOpen(true);
      return;
    }
    if (wa) {
      window.open(wa, "_blank", "noopener,noreferrer");
      return;
    }
    if (mailLink) {
      window.location.href = mailLink;
      return;
    }
    if (urlLink) {
      window.open(urlLink, "_blank", "noopener,noreferrer");
      return;
    }
    document.getElementById("job-apply")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div>
      {!preview && (
        <div className="container-page pt-5">
          <button
            type="button"
            onClick={() => {
              sessionStorage.setItem("jobs-scroll-position", window.scrollY.toString());
              const targetUrl = (returnUrl ?? sessionStorage.getItem("jobs-return-url")) || "/jobs";
              router.push(targetUrl);
            }}
            className="inline-flex items-center gap-1 cursor-pointer text-sm text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" /> {t("nav_jobs")}
          </button>
        </div>
      )}

      <div className="container-page py-6">
        {closed && (
          <div className="mb-5 flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950">
            <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-white">{t("job_closed")}</span>
            <p className="text-sm text-amber-800 dark:text-amber-300">{t("job_closed_note")}</p>
          </div>
        )}
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          {/* min-w-0 is required on both grid children: grid items default to
              min-width:auto, and the poster <img> (a replaced element) would
              otherwise force this mobile column wider than the viewport. */}
          <div className="min-w-0">
            <div className={`rounded-2xl border bg-card p-5 sm:p-6 ${job.tier === "premium" ? "border-amber-300/60" : job.tier === "featured" ? "border-primary/30" : "border-border"}`}>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 flex-1 items-start gap-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-border bg-secondary">
                    <LogoImage src={job.logo} alt={job.company} name={job.company} icon={categoryIcon(job.categorySlug)} />
                  </div>
                  <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {job.tier === "premium" && (
                      <span className="rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
                        PREMIUM
                      </span>
                    )}
                    {job.tier === "featured" && (
                      <span className="rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-primary-foreground shadow-sm">
                        FEATURED
                      </span>
                    )}
                    {job.category && (
                      <span className="inline-flex items-center rounded-full border border-border bg-secondary/50 px-2.5 py-1 text-xs font-medium text-muted-foreground">
                        {job.category}
                      </span>
                    )}
                  </div>
                  <h1 className="mt-1.5 break-words font-heading text-2xl font-extrabold leading-tight text-foreground sm:text-3xl">
                    {job.title}
                  </h1>
                  {/* Other roles advertised by the same posting (migration 025).
                      The h1 carries the primary title for SEO/slug; all roles are
                      otherwise equal and each one is searchable. */}
                  {jobTitles(job).length > 1 && (
                    <div className="mt-3 rounded-xl border border-primary/15 bg-primary/[0.035] p-3 sm:p-4">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Briefcase className="h-4 w-4 shrink-0 text-primary" />
                        {t("roles_also_open")}
                      </p>
                      <ul aria-label={t("roles_also_open")} className="mt-2 flex flex-wrap gap-2">
                        {jobTitles(job).slice(1).map((role) => (
                          <li
                            key={role}
                            className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-sm font-semibold leading-snug text-foreground"
                          >
                            {role}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Building2 className="h-4 w-4" />
                    <Link href={`/companies/${companySlug(job.company)}`} className="hover:text-primary hover:underline">
                      {job.company}
                    </Link>
                  </p>
                </div>
              </div>

                {!preview && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                    <Button type="button" variant="outline" size="sm" onClick={handleShare} aria-label={t("share")}>
                      <Share2 className="h-4 w-4" />
                      <span className="hidden sm:inline">{t("share")}</span>
                    </Button>
                  </div>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <DetailRow icon={Wallet} label={t("salary")} value={salary} />
                <DetailRow icon={Clock} label={t("posted_on")} value={formatPostedTime(job.publishedAt, job.publishedDaysAgo, lang)} />
                {job.deadline ? (<DetailRow icon={Calendar} label={t("deadline")} value={job.deadline} />) : null}
                <DetailRow icon={Users} label={t("positions")} value={String(job.positions)} />
                {job.experience && (
                  <DetailRow icon={GraduationCap} label={t("experience")} value={job.experience} />
                )}
                {job.education && <DetailRow icon={GraduationCap} label={t("education")} value={job.education} />}
                {job.workMode && (
                  <DetailRow icon={Globe} label={t("work_arrangement")} value={t(job.workMode)} />
                )}
              </div>

              {/* Optional employer-uploaded poster (migration 022). Shown inline
                  (contained, never cropped) and opens full size in a lightbox. */}
              {posterUrl && (
                <button
                  type="button"
                  onClick={() => setPosterOpen(true)}
                  aria-label={t("view_poster")}
                  className="group relative mt-5 block w-full overflow-hidden rounded-xl border border-border bg-secondary/40"
                >
                  {/* Poster area always keeps a minimum height so it never collapses
                      while loading (no "flash of nothing"). A placeholder surface
                      with a spinner is shown until the image loads, then the real
                      poster fades in. */}
                  <div className="relative flex w-full items-center justify-center min-h-[150px] sm:min-h-[200px]">
                    {!posterLoaded && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-secondary/30">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-border mb-2 bg-secondary/60">
                          <PosterIcon
                            className="h-5 w-5 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </div>
                        <Loader2
                          className="h-5 w-5 animate-spin text-muted-foreground"
                          aria-hidden="true"
                        />
                      </div>
                    )}
                    <Image
                      src={posterUrl}
                      alt={`${job.title} — ${job.company}`}
                      loading="eager"
                      onLoad={() => setPosterLoaded(true)}
                      onError={() => setPosterLoaded(true)}
                      style={{ opacity: posterLoaded ? 1 : 0 }}
                      className="mx-auto max-h-[70vh] w-auto max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.01]"
                      unoptimized={posterUrl.startsWith("http") && !posterUrl.includes("supabase")}
                    />
                  </div>
                  <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white">
                    <Maximize2 className="h-3 w-3" aria-hidden /> {t("view_poster")}
                  </span>
                </button>
              )}

              <div className="mt-6 space-y-6">
                {(locationLine || typeLine) && (
                  <div className="space-y-1.5 text-sm">
                    {locationLine ? (
                      <p className="min-w-0 break-words">
                        <span className="text-slate-500">{t("location")}: </span>
                        <span className="font-medium text-slate-800">{locationLine}</span>
                      </p>
                    ) : null}
                    {typeLine ? (
                      <p className="min-w-0 break-words">
                        <span className="text-slate-500">{t("job_type")}: </span>
                        <span className="font-medium text-slate-800">{typeLine}</span>
                      </p>
                    ) : null}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="mb-2 font-heading text-lg font-bold text-foreground">{t("job_description")}</h2>
                  <RichContent html={job.description} className="min-w-0 break-words whitespace-pre-wrap" />
                </div>
                <Section title={t("responsibilities")}>{job.responsibilities}</Section>
                <Section title={t("requirements")}>{job.requirements}</Section>
                <Section title={t("benefits")}>{job.benefits}</Section>
                <Section title={t("skills")}>{job.skills}</Section>
                {job.languages.length > 0 && <Section title={t("languages")}>{job.languages}</Section>}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-border pt-5">
              {preview ? (
                <p className="text-sm text-muted-foreground">
                  Reporting and sharing are disabled while the job is still awaiting review.
                </p>
              ) : (
                <>
                  <ReportJob job={job} />
                  <button
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
                  >
                    <Share2 className="h-4 w-4" /> {t("share")}
                  </button>
                </>
              )}
            </div>

            {/* Mobile-only inline Apply CTA — placed directly in the page
                content flow, right below the job specification card, so it never
                overlaps the fixed bottom navigation (Task 1). Desktop and
                tablet use the sidebar apply box instead. */}
            <div id="job-apply" className="mt-6 rounded-2xl border border-primary/20 bg-card p-5 md:hidden">
              {closed ? (
                <Button disabled className="w-full bg-amber-500 text-white">
                  {t("job_closed")}
                </Button>
              ) : preview ? (
                <p className="text-sm text-muted-foreground">
                  Applying is disabled in preview mode — this job is not published yet.
                </p>
              ) : (
                <>
                  <h3 className="font-heading text-base font-bold">{t("apply_now")}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{t("choose_apply")}</p>
                  <div className="mt-3 space-y-2.5">
                    {applyWeb && (
                      <Button className="w-full" onClick={() => setApplyOpen(true)}>
                        <FileText className="h-4 w-4" /> {t("apply_now")}
                      </Button>
                    )}
                    {wa && (
                      <Button asChild className="w-full bg-[#25D366] text-white hover:bg-[#1da851]">
                        <a href={wa} target="_blank" rel="noopener noreferrer">
                          <MessageCircle className="h-4 w-4" /> {t("apply_now")}
                        </a>
                      </Button>
                    )}
                    {mailLink && (
                      <Button asChild variant="outline" className="w-full">
                        <a href={mailLink}>
                          <Mail className="h-4 w-4" /> Email
                        </a>
                      </Button>
                    )}
                    {urlLink && (
                      <Button asChild variant="outline" className="w-full">
                        <a href={urlLink} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4" /> {t("apply_via_external")}
                        </a>
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
            {closed ? (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950">
                <h3 className="font-heading text-base font-bold text-amber-800 dark:text-amber-300">{t("job_closed")}</h3>
                <p className="mt-2 text-sm text-amber-800/80 dark:text-amber-300/80">{t("job_closed_note")}</p>
              </div>
            ) : (
            <div id="job-apply-sidebar" className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              {/* Apply buttons live in the inline mobile CTA below the spec card
                  (<md); on sm+ screens this sidebar box takes over. */}
              <div className="hidden md:block">
                {preview ? (
                  <>
                    <h3 className="font-heading text-base font-bold">{t("apply_now")}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Applying is disabled in preview mode — this job is not published yet.
                    </p>
                  </>
                ) : (
                  <>
                    <h3 className="font-heading text-base font-bold">{t("apply_now")}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{t("choose_apply")}</p>
                    <div className="mt-4 space-y-2.5">
                    {applyWeb && (
                      <Button className="w-full" onClick={() => setApplyOpen(true)}>
                        <FileText className="h-4 w-4" /> {t("apply_via_web")}
                      </Button>
                    )}
                    {wa && (
                      <Button asChild className="w-full bg-[#25D366] text-white hover:bg-[#1da851]">
                        <a href={wa} target="_blank" rel="noopener noreferrer">
                          <MessageCircle className="h-4 w-4" /> WhatsApp
                        </a>
                      </Button>
                    )}
                    {mailLink && (
                      <Button asChild variant="outline" className="w-full">
                        <a href={mailLink}>
                          <Mail className="h-4 w-4" /> Email
                        </a>
                      </Button>
                    )}
                    {urlLink && (
                      <Button asChild variant="outline" className="w-full">
                        <a href={urlLink} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4" /> {t("apply_via_external")}
                        </a>
                      </Button>
                    )}
                    </div>
                  </>
                )}
              </div>
              <div className="mt-4 rounded-xl bg-secondary/60 p-3 text-xs text-muted-foreground">
                {job.deadline ? (
                  <p className="font-medium text-foreground">
                    {t("deadline")}: {job.deadline}
                  </p>
                ) : (
                  <p className="font-medium text-foreground">
                    {lang === "id" ? "Tanpa batas waktu lamaran" : "No application deadline"}
                  </p>
                )}
                <p className="mt-1">{t("trust_reviewed")}</p>
              </div>
            </div>
            )}
          </aside>
        </div>

        {related.length > 0 && !preview && (
          <div className="mt-14">
            <h2 className="mb-5 font-heading text-xl font-bold sm:text-2xl">{t("related_jobs")}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((j) => (
                <JobCard key={j.id} job={j} />
              ))}
            </div>
          </div>
        )}
      </div>

      {!preview && (
        <ApplyWebDialog jobSlug={job.slug} jobTitle={job.title} open={applyOpen} onOpenChange={setApplyOpen} />
      )}

      {/* Poster lightbox — full-size view of the uploaded poster. */}
      {posterUrl && (
        <Dialog
          open={posterOpen}
          onOpenChange={setPosterOpen}
          className="max-w-4xl border-white/10 bg-neutral-950/95 p-2 sm:p-3"
        >
          <DialogCloseButton onClose={() => setPosterOpen(false)} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <Image
            src={posterUrl}
            alt={`${job.title} — ${job.company}`}
            className="mx-auto max-h-[80vh] w-auto max-w-full rounded-lg object-contain"
            unoptimized={posterUrl.startsWith("http") && !posterUrl.includes("supabase")}
          />
        </Dialog>
      )}
    </div>
  );
}
