import React from "react";
import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { locations, jobs } from "@/data/mockData";

export default function BrowseByLocation() {
  const { t } = useLang();
  const count = (slug) => jobs.filter((j) => locations.find((l) => l.slug === slug)?.name === j.regency || locations.find((l) => l.slug === slug)?.areas.includes(j.area)).length;

  return (
    <section className="container-page py-10 sm:py-14">
      <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{t("browse_location")}</h2>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {locations.map((loc) => (
          <Link
            key={loc.slug}
            to={`/locations/${loc.slug}`}
            className="group flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold text-foreground group-hover:text-primary">{loc.name}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{count(loc.slug)} {t("jobs_count")}</p>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/5 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <MapPin className="h-4 w-4" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}