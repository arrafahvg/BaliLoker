import React from "react";
import { Link, useParams } from "react-router-dom";
import {
  MapPin, Briefcase, Wallet, Clock, Calendar, GraduationCap, Users, Globe,
  Mail, MessageCircle, ExternalLink, Building2, Instagram, Share2, ArrowLeft,
  ChevronDown,
} from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { getJobBySlug, jobs, formatIDR } from "@/data/mockData";
import { formatPostedTime } from "@/utils";
import { useToast } from "@/components/ui/use-toast";
import { Image } from "@/components/ui/image";
import { Button } from "@/components/ui/button";
import JobCard from "@/components/jobs/JobCard";
import ReportJob from "@/components/jobs/ReportJob";

function DetailRow({ icon: Icon, label, value }) {
  const valueRef = React.useRef(null);
  const [clippable, setClippable] = React.useState(false);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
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
        clippable ? "cursor-pointer select-none hover:bg-accent/40 active:bg-accent/60" : ""
      }`}
      onClick={clippable ? () => setOpen((v) => !v) : undefined}
      role={clippable ? "button" : undefined}
      aria-expanded={clippable ? open : undefined}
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
              open ? "break-words" : "truncate"
            }`}
          >
            {value}
          </p>
        </div>
        {clippable && (
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
          />
        )}
      </div>
    </div>
  );
}

function Section({ title, children }) {
  if (!children) return null;
  return (
    <div>
      <h2 className="mb-2 font-heading text-lg font-bold text-foreground">{title}</h2>
      {children}
    </div>
  );
}

export default function JobDetail() {
  const { t, lang } = useLang();
  const { slug } = useParams();
  const { toast } = useToast();
  const job = getJobBySlug(slug);

  if (!job) {
    return (
      <div className="container-page py-20 text-center">
        <p className="text-lg font-semibold">{t("no_results")}</p>
        <Button asChild className="mt-4"><Link to="/jobs">{t("nav_jobs")}</Link></Button>
      </div>
    );
  }

  const salary = job.salaryVisible && job.salaryMin
    ? `${formatIDR(job.salaryMin)}${job.salaryMax ? " – " + formatIDR(job.salaryMax) : ""}${t("per_month")}`
    : job.salaryMin ? t("negotiable") : t("not_specified");

  const waText = encodeURIComponent(
    lang === "id"
      ? `Halo, saya tertarik dengan lowongan ${job.title} di ${job.company}. Saya ingin melamar posisi tersebut.`
      : `Hello, I'm interested in the ${job.title} position at ${job.company}. I'd like to apply.`
  );
  const waLink = job.applyMethods?.whatsapp ? `https://wa.me/${job.applyMethods.whatsapp}?text=${waText}` : null;
  const mailLink = job.applyMethods?.email ? `mailto:${job.applyMethods.email}?subject=${encodeURIComponent("Lamaran: " + job.title)}` : null;
  const urlLink = job.applyMethods?.url || null;

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: job.title, text: `${job.title} — ${job.company}`, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast({ description: t("link_copied") });
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        try {
          await navigator.clipboard.writeText(window.location.href);
          toast({ description: t("link_copied") });
        } catch {}
      }
    }
  };

  const hasSalary = job.salaryMin || job.salaryVisible;
  const detailsRows = [
    { icon: Briefcase, label: t("category"), value: job.category, show: !!job.category },
    { icon: Globe, label: t("work_arrangement"), value: workModeLabel, show: !!job.workMode },
    { icon: Wallet, label: t("salary"), value: salary, show: !!hasSalary },
    { icon: GraduationCap, label: t("experience"), value: job.experience, show: !!job.experience },
    { icon: Users, label: t("positions"), value: job.positions, show: !!job.positions },
    { icon: Calendar, label: t("deadline"), value: job.deadline, show: !!job.deadline },
  ].filter((row) => row.show);

  const related = jobs.filter((j) => j.categorySlug === job.categorySlug && j.id !== job.id).slice(0, 3);
  const workModeLabel = t(job.workMode);

  return (
    <div className="pb-24 md:pb-0">
      {/* Breadcrumb */}
      <div className="container-page pt-5">
        <Link to="/jobs" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> {t("nav_jobs")}
        </Link>
      </div>

      <div className="container-page py-6">
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          {/* min-w-0 on both grid children: grid items default to min-width:auto,
              so wide intrinsic content would otherwise overflow on mobile. */}
          <div className="min-w-0">
            {/* Header card */}
            <div className={`rounded-2xl border bg-card p-5 sm:p-6 ${job.tier === "premium" ? "border-amber-300/60" : job.tier === "featured" ? "border-primary/30" : "border-border"}`}>
              <div className="flex items-start gap-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-border bg-secondary">
                  {job.logo ? (
                    <Image src={job.logo} alt={job.company} className="h-full w-full" fittingType="fill" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-lg font-bold text-muted-foreground">
                      {job.company.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {job.tier === "premium" && <span className="rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-2 py-0.5 text-[10px] font-bold uppercase text-white">PREMIUM</span>}
                    {job.tier === "featured" && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase text-primary-foreground">FEATURED</span>}
                    <span className="text-xs text-muted-foreground">{job.type}</span>
                  </div>
                  <h1 className="mt-1.5 font-heading text-2xl font-extrabold leading-tight text-foreground sm:text-3xl">{job.title}</h1>
                  <p className="mt-1 font-medium text-muted-foreground">{job.company}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" /> {job.area ? `${job.area}, ` : ""}{job.regency}</span>
                    <span className="inline-flex items-center gap-1"><Wallet className="h-4 w-4" /> {salary}</span>
                    <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" /> {t("posted")} {formatPostedTime(job, lang)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick facts grid */}
            {detailsRows.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {detailsRows.map(({ icon, label, value }) => (
                  <DetailRow key={label} icon={icon} label={label} value={value} />
                ))}
              </div>
            )}

            {/* Description */}
            <div className="mt-8 space-y-6">
              <Section title={lang === "id" ? "Deskripsi Pekerjaan" : "Job Description"}>
                <p className="whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">{job.description}</p>
              </Section>

              {job.responsibilities?.length > 0 && (
                <Section title={t("responsibilities")}>
                  <ul className="space-y-2">
                    {job.responsibilities.map((r, i) => (
                      <li key={i} className="flex gap-2.5 text-sm text-muted-foreground">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /> {r}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {job.requirements?.length > 0 && (
                <Section title={t("requirements")}>
                  <ul className="space-y-2">
                    {job.requirements.map((r, i) => (
                      <li key={i} className="flex gap-2.5 text-sm text-muted-foreground">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /> {r}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {job.benefits?.length > 0 && (
                <Section title={t("benefits")}>
                  <div className="flex flex-wrap gap-2">
                    {job.benefits.map((b, i) => (
                      <span key={i} className="rounded-full bg-primary/5 px-3 py-1.5 text-sm font-medium text-primary">{b}</span>
                    ))}
                  </div>
                </Section>
              )}

              {job.skills?.length > 0 && (
                <Section title={t("skills")}>
                  <div className="flex flex-wrap gap-2">
                    {job.skills.map((s, i) => (
                      <span key={i} className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground">{s}</span>
                    ))}
                  </div>
                </Section>
              )}
            </div>

            {/* Company info */}
            <div className="mt-8 rounded-2xl border border-border bg-secondary/30 p-5">
              <h2 className="mb-3 font-heading text-lg font-bold text-foreground">{t("company_info")}</h2>
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">{job.company}</p>
                  {job.companyDesc && <p className="mt-1 text-sm text-muted-foreground">{job.companyDesc}</p>}
                  <div className="mt-3 flex flex-wrap gap-3 text-sm">
                    {job.website && <a href={job.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><Globe className="h-4 w-4" /> Website</a>}
                    {job.instagram && <span className="inline-flex items-center gap-1 text-muted-foreground"><Instagram className="h-4 w-4" /> {job.instagram}</span>}
                  </div>
                </div>
              </div>
            </div>

            {/* Report + share */}
            <div className="mt-6 flex items-center justify-between border-t border-border pt-5">
              <ReportJob job={job} />
              <button
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
              >
                <Share2 className="h-4 w-4" /> {t("share_job")}
              </button>
            </div>
          </div>

          {/* Sidebar - Apply */}
          <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h3 className="font-heading text-base font-bold">{t("apply_now")}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{lang === "id" ? "Pilih cara melamar di bawah ini." : "Choose how to apply below."}</p>
              <div className="mt-4 space-y-2.5">
                {waLink && (
                  <Button asChild className="w-full justify-center bg-[#25D366] text-white hover:bg-[#1da851]">
                    <a href={waLink} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 h-4 w-4" /> WhatsApp</a>
                  </Button>
                )}
                {mailLink && (
                  <Button asChild variant="outline" className="w-full justify-center">
                    <a href={mailLink}><Mail className="mr-2 h-4 w-4" /> Email</a>
                  </Button>
                )}
                {urlLink && (
                  <Button asChild variant="outline" className="w-full justify-center">
                    <a href={urlLink} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" /> {lang === "id" ? "Lamar via Web" : "Apply via Web"}</a>
                  </Button>
                )}
              </div>
              <div className="mt-4 rounded-xl bg-secondary/60 p-3 text-xs text-muted-foreground">
                {job.deadline ? (
                  <p className="font-medium text-foreground">{t("deadline")}: {job.deadline}</p>
                ) : (
                  <p className="font-medium text-foreground">{lang === "id" ? "Tanpa batas waktu lamaran" : "No application deadline"}</p>
                )}
                <p className="mt-1">{t("trust_reviewed")}</p>
              </div>
            </div>
          </aside>
        </div>

        {/* Related */}
        {related.length > 0 && (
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

      {/* Sticky mobile apply bar */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-background/95 p-3 backdrop-blur-md md:hidden">
        <div className="flex items-center gap-2">
          {waLink ? (
            <Button asChild className="flex-1 bg-[#25D366] text-white hover:bg-[#1da851]">
              <a href={waLink} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-1.5 h-4 w-4" /> {t("apply_now")}</a>
            </Button>
          ) : mailLink ? (
            <Button asChild className="flex-1"><a href={mailLink}><Mail className="mr-1.5 h-4 w-4" /> {t("apply_now")}</a></Button>
          ) : urlLink ? (
            <Button asChild className="flex-1"><a href={urlLink} target="_blank" rel="noopener noreferrer">{t("apply_now")}</a></Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}