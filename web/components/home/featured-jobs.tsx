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
  // The server already fetched featured jobs via getFeaturedJobs(6), which filters
  // featured_end > now() AND tier in (premium, featured). No client-side filtering
  // needed — using the jobs directly prevents the CLS that occurred when the
  // section rendered empty on the server and filled on the client.
  const featured = jobs.slice(0, 6);

  // Hide the entire section when no featured jobs exist
  if (featured.length === 0) return null;

  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-b from-[#F4FBF7]/65 via-[#F4FBF7]/35 to-background py-10 sm:py-14">
      <div className="container-page relative isolate">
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
