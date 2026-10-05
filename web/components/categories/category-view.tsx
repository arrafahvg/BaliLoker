"use client";

import Link from "next/link";
import { ArrowLeft, Frown } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { categoryLabel } from "@/lib/category-label";
import type { Category, Job } from "@/types";
import JobCard from "@/components/jobs/job-card";
import PageHeader from "@/components/layout/page-header";
import SeoBlock from "@/components/seo/seo-block";

export interface SeoContent {
  title: string;
  paragraphs: string[];
  linksTitle?: string;
  links?: { href: string; label: string }[];
}

export default function CategoryView({ category: cat, jobs, seo }: { category: Category; jobs: Job[]; seo?: SeoContent }) {
  const { t, lang } = useLang();
  const list = jobs.filter((job) => (job.categorySlugs ?? [job.categorySlug]).includes(cat.slug));

  // Featured (tier === "featured") and Premium (tier === "premium") jobs are
  // always pinned to the top of the category results, ahead of Basic jobs.
  const pinned = list.filter((job) => job.tier === "featured" || job.tier === "premium");
  const rest = list.filter((job) => job.tier !== "featured" && job.tier !== "premium");

  return (
    <>
      <PageHeader title={categoryLabel(cat, lang)} subtitle={list.length + " " + t("jobs_count")}>
        <Link href="/categories" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> {t("nav_categories")}
        </Link>
      </PageHeader>
      <div className="container-page py-8">
        {seo && <SeoBlock title={seo.title} paragraphs={seo.paragraphs} linksTitle={seo.linksTitle} links={seo.links} />}
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card py-16 text-center">
            <Frown className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <p className="mt-3 font-semibold text-foreground">{t("no_results")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("no_results_sub")}</p>
          </div>
        ) : (
          <>
            {pinned.length > 0 && (
              <div className="mb-8">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("featured_jobs")}
                </p>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {pinned.map((job) => (
                    <JobCard key={job.id} job={job} />
                  ))}
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
