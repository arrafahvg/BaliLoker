"use client";

import Link from "next/link";
import { ArrowLeft, MapPin, Frown } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { getLocationBySlug, jobsByLocation } from "@/data/seed";
import JobCard from "@/components/jobs/job-card";
import PageHeader from "@/components/layout/page-header";

export default function LocationView({ slug }: { slug: string }) {
  const { t } = useLang();
  const loc = getLocationBySlug(slug);
  if (!loc) {
    return (
      <div className="container-page py-20 text-center">
        <p className="text-lg font-semibold">{t("no_results")}</p>
        <Link href="/" className="mt-4 inline-block text-primary hover:underline">
          {t("nav_home")}
        </Link>
      </div>
    );
  }
  const list = jobsByLocation(slug);

  return (
    <>
      <PageHeader title={`${t("jobs_in")} ${loc.name}`} subtitle={`${list.length} ${t("jobs_count")}`}>
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> {t("nav_home")}
        </Link>
      </PageHeader>
      <div className="container-page py-8">
        {loc.areas.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4" /> {t("areas")}:
            </span>
            {loc.areas.map((a) => (
              <span key={a} className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground">
                {a}
              </span>
            ))}
          </div>
        )}
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card py-16 text-center">
            <Frown className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <p className="mt-3 font-semibold text-foreground">{t("no_results")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("no_results_sub")}</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}