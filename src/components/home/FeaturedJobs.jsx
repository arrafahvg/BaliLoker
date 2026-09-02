import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import JobCard from "@/components/jobs/JobCard";
import { jobs } from "@/data/mockData";

export default function FeaturedJobs() {
  const { t } = useLang();
  const featured = jobs
    .filter((j) => j.tier === "premium" || j.tier === "featured")
    .sort((a, b) => (a.tier === "premium" ? -1 : 1) - (b.tier === "premium" ? -1 : 1))
    .slice(0, 6);

  return (
    <section className="container-page py-10 sm:py-14">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{t("featured_jobs")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("trust_reviewed")}</p>
        </div>
        <Link to="/jobs?featured=1" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:gap-1.5 transition-all">
          {t("view_all")} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {featured.map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
      </div>
    </section>
  );
}