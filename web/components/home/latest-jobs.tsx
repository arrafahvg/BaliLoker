"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import JobCard from "@/components/jobs/job-card";
import { Button } from "@/components/ui/button";
import type { Job } from "@/types";

export default function LatestJobs({ jobs }: { jobs: Job[] }) {
  const { t } = useLang();

  /**
   * Homepage "Semua Lowongan" / "All Jobs" list — strictly chronological:
   * sorted by published date (publication_start, fallback created_at)
   * descending with NO Featured/Premium pinning. Pinning stays on /jobs.
   */
  const latest = [...jobs]
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
    .slice(0, 9);

  return (
    <section className="container-page py-10 sm:py-14">
      <div className="flex items-end justify-between">
        <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{t("all_jobs")}</h2>
        <Link href="/jobs" className="inline-flex items-center gap-1 text-sm font-semibold text-primary transition-all hover:gap-1.5">
          {t("view_all")} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {latest.map((job, i) =>
          i < 6 ? (
            <JobCard key={job.id} job={job} />
          ) : (
            // 3rd row (cards 7-9) only on sm+ screens; keep mobile at 6 cards.
            <div key={job.id} className="hidden sm:contents">
              <JobCard job={job} />
            </div>
          )
        )}
      </div>
      <div className="mt-7 flex justify-center">
        <Button asChild variant="outline">
          <Link href="/jobs" className="inline-flex items-center gap-2">
            {t("show_more")} <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
