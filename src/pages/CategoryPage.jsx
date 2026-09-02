import React from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { getCategoryBySlug, jobsByCategory } from "@/data/mockData";
import JobCard from "@/components/jobs/JobCard";
import PageHeader from "@/components/layout/PageHeader";

export default function CategoryPage() {
  const { t } = useLang();
  const { slug } = useParams();
  const cat = getCategoryBySlug(slug);
  if (!cat) {
    return (
      <div className="container-page py-20 text-center">
        <p className="text-lg font-semibold">{t("no_results")}</p>
        <Link to="/categories" className="mt-4 inline-block text-primary hover:underline">{t("nav_categories")}</Link>
      </div>
    );
  }
  const list = jobsByCategory(slug);
  return (
    <>
      <PageHeader title={cat.name} subtitle={`${list.length} ${t("jobs_count")}`}>
        <Link to="/categories" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> {t("nav_categories")}
        </Link>
      </PageHeader>
      <div className="container-page py-8">
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card py-16 text-center">
            <p className="font-semibold text-foreground">{t("no_results")}</p>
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