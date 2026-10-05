"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n/context";
import type { Category, Job } from "@/types";
import { categoryIcon } from "@/lib/category-icons";
import { categoryLabel } from "@/lib/category-label";

export default function BrowseByCategory({ categories, jobs }: { categories: Category[]; jobs: Job[] }) {
  const { t, lang } = useLang();
  const count = (slug: string) => jobs.filter((j) => (j.categorySlugs ?? [j.categorySlug]).includes(slug)).length;

  return (
    <section className="bg-secondary/40 py-10 sm:py-14">
      <div className="container-page">
        <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{t("browse_category")}</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {categories.slice(0, 12).map((cat) => {
            const Icon = categoryIcon(cat.icon);
            return (
              <Link
                key={cat.slug}
                href={`/categories/${cat.slug}`}
                className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">{categoryLabel(cat, lang)}</p>
                  <p className="text-xs text-muted-foreground">
                    {count(cat.slug)} {t("jobs_count")}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
