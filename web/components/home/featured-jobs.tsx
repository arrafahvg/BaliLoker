"use client";

import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import JobCard from "@/components/jobs/job-card";
import { Button } from "@/components/ui/button";
import type { Job } from "@/types";
import { PuraMeruVector } from "@/components/home/balinese-section-vectors";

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
      {/* Soft mint accent container so "Lowongan Unggulan" stands out from the
          plain job grid below (Task 2B). */}
      <div className="relative isolate overflow-hidden rounded-3xl bg-[#F4FBF7] px-4 py-8 ring-1 ring-emerald-500/10 sm:px-8 lg:py-12">
        <PuraMeruVector />
        <div className="relative z-10">
          <div className="flex items-end justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" /> {t("featured_badge")}
              </span>
              <h2 className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("featured_jobs")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("trust_reviewed")}</p>
            </div>
            <Link href="/jobs" className="inline-flex items-center gap-1 text-sm font-semibold text-primary transition-all hover:gap-1.5">
              {t("view_all")} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((job) => (
              <JobCard key={job.id} job={job} featured />
            ))}
          </div>
          <div className="mt-7 flex justify-center">
            <Button asChild variant="outline">
              <Link href="/jobs" className="inline-flex items-center gap-2">
                {t("show_more")} <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
