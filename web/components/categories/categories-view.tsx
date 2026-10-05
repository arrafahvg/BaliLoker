"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n/context";
import type { Category, Job } from "@/types";
import { categoryIcon } from "@/lib/category-icons";
import { categoryLabel } from "@/lib/category-label";
import PageHeader from "@/components/layout/page-header";
import { cn } from "@/lib/utils";

export default function CategoriesView({ categories, jobs }: { categories: Category[]; jobs: Job[] }) {
  const { t, lang } = useLang();
  const count = (slug: string) => jobs.filter((j) => (j.categorySlugs ?? [j.categorySlug]).includes(slug)).length;

  // Only categories with at least one published job are linked. /categories/[slug]
  // deliberately 404s for an empty category (thin "Ada 0 lowongan" content, and
  // it is left out of the sitemap), so rendering a link here would hand visitors
  // a dead end. The twelve categories added in migration 029 start empty and
  // appear on their own once a job lands in them. They remain selectable in the
  // post-job wizard, so employers can still post into them straight away.
  const visible = categories.filter((cat) => count(cat.slug) > 0);

  return (
    <>
      <PageHeader title={t("nav_categories")} subtitle={t("browse_category")} />
      <div className="container-page py-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((cat) => {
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
    </>
  );
}
