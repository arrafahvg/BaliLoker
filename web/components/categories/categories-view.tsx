"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n/context";
import type { Category, Job } from "@/types";
import { categoryIcon } from "@/lib/category-icons";
import PageHeader from "@/components/layout/page-header";
import { cn } from "@/lib/utils";

export default function CategoriesView({ categories, jobs }: { categories: Category[]; jobs: Job[] }) {
  const { t } = useLang();
  const count = (slug: string) => jobs.filter((j) => (j.categorySlugs ?? [j.categorySlug]).includes(slug)).length;

  return (
    <>
      <PageHeader title={t("nav_categories")} subtitle={t("browse_category")} />
      <div className="container-page py-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((cat) => {
            const Icon = categoryIcon(cat.icon);
            return (
              <Link
                key={cat.slug}
                href={`/categories/${cat.slug}`}
                className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
              >
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">{cat.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {count(cat.slug)} {t("jobs_count")}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}
