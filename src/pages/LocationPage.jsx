import React from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, MapPin } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { getLocationBySlug, jobsByLocation } from "@/data/mockData";
import JobCard from "@/components/jobs/JobCard";
import PageHeader from "@/components/layout/PageHeader";

export default function LocationPage() {
  const { t, lang } = useLang();
  const { slug } = useParams();
  const loc = getLocationBySlug(slug);
  if (!loc) {
    return (
      <div className="container-page py-20 text-center">
        <p className="text-lg font-semibold">{t("no_results")}</p>
        <Link to="/" className="mt-4 inline-block text-primary hover:underline">{t("nav_home")}</Link>
      </div>
    );
  }
  const list = jobsByLocation(slug);
  return (
    <>
      <PageHeader
        title={`${t("jobs_in")} ${loc.name}`}
        subtitle={`${list.length} ${t("jobs_count")}`}
      >
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> {t("nav_home")}
        </Link>
      </PageHeader>
      <div className="container-page py-8">
        {loc.areas.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-4 w-4" /> {lang === "id" ? "Area" : "Areas"}:</span>
            {loc.areas.map((a) => (
              <span key={a} className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground">{a}</span>
            ))}
          </div>
        )}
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