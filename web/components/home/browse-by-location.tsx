"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import type { Job, Location } from "@/types";
import { getLocationSlugForJob } from "@/lib/location";

export default function BrowseByLocation({ locations, jobs }: { locations: Location[]; jobs: Job[] }) {
  const { t } = useLang();

  return (
    <section className="container-page py-10 sm:py-14">
      <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{t("browse_location")}</h2>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {locations.map((loc) => {
          const count = jobs.filter((j) => getLocationSlugForJob(loc.slug, j)).length;
          return (
            <Link
              key={loc.slug}
              href={`/locations/${loc.slug}`}
              className="group flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground group-hover:text-primary">{loc.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {count} {t("jobs_count")}
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/5 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <MapPin className="h-4 w-4" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
