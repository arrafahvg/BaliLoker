"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { getCategoryBySlug, jobsByCategory } from "@/data/seed";
import JobCard from "@/components/jobs/job-card";
import PageHeader from "@/components/layout/page-header";
import { Frown } from "lucide-react";

export default function CategoryView({ slug }: { slug: string }) {
  const { t } = useLang();
  const cat = getCategoryBySlug(slug);
  if (!cat) {
    return (
      <div className="container-page py-20 text-center">
        <p className="text-lg font-semibold">{t("no_results")}</p>
        <Link href="/categories" className="mt-4 inline-block text-primary hover:underline">
          {t("nav_categories")}
        </Link>
      </div>
    );
  }
  const list = jobsByCategory(slug);

  return (
    <>
      <PageHeader title={cat.name} subtitle={`${list.length} ${t("jobs_count")}`}>
        <Link href="/categories" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> {t("nav_categories")}
        </Link>
      </PageHeader>
      <div className="container-page py-8">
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