"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import JobCard from "@/components/jobs/job-card";
import type { Job } from "@/types";

export default function FeaturedJobs({ jobs }: { jobs: Job[] }) {
  const { t } = useLang();
  const featured = jobs
    .filter((j) => j.tier === "premium" || j.tier === "featured")
    .sort((a, b) => (a.tier === "premium" ? -1 : 1) - (b.tier === "premium" ? -1 : 1))
    .slice(0, 6);

  // Hide the entire section when no featured jobs exist
  if (featured.length === 0) return null;

  return (
    <section className="container-page py-10 sm:py-14">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{t("featured_jobs")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("trust_reviewed")}</p>
        </div>
        <Link href="/jobs?featured=1" className="inline-flex items-center gap-1 text-sm font-semibold text-primary transition-all hover:gap-1.5">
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
