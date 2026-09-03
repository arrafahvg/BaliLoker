"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import JobCard from "@/components/jobs/job-card";
import type { Job } from "@/types";

export default function LatestJobs({ jobs }: { jobs: Job[] }) {
  const { t } = useLang();

  /**
   * Sort logic:
   * 1. Featured jobs (premium/featured tier) published within last 7 days are PINNED to top.
   * 2. Premium tier sorts above featured tier within the pinned group.
   * 3. All other jobs sort by most recent first (no time limit).
   */
  const latest = [...jobs].sort((a, b) => {
    const aPinned = (a.tier === "premium" || a.tier === "featured") && a.publishedDaysAgo <= 7;
    const bPinned = (b.tier === "premium" || b.tier === "featured") && b.publishedDaysAgo <= 7;

    // Both pinned: premium first, then by most recent
    if (aPinned && bPinned) {
      if (a.tier === "premium" && b.tier !== "premium") return -1;
      if (b.tier === "premium" && a.tier !== "premium") return 1;
      return a.publishedDaysAgo - b.publishedDaysAgo;
    }

    // Only a pinned: a goes first
    if (aPinned) return -1;
    // Only b pinned: b goes first
    if (bPinned) return 1;

    // Neither pinned: sort by most recent
    return a.publishedDaysAgo - b.publishedDaysAgo;
  }).slice(0, 6);

  return (
    <section className="container-page py-10 sm:py-14">
      <div className="flex items-end justify-between">
        <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{t("latest_jobs")}</h2>
        <Link href="/jobs" className="inline-flex items-center gap-1 text-sm font-semibold text-primary transition-all hover:gap-1.5">
          {t("view_all")} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {latest.map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
      </div>
    </section>
  );
}
