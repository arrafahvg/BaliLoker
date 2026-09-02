import React from "react";
import { Link } from "react-router-dom";
import {
  Palmtree, Building2, UtensilsCrossed, ShoppingBag, TrendingUp, Megaphone,
  FileText, Calculator, Users, Laptop, Palette, GraduationCap, HeartPulse,
  Wrench, HardHat, Truck, Headphones, ShieldCheck, Car, Sparkles, Briefcase, Globe,
} from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { categories, jobs } from "@/data/mockData";
import PageHeader from "@/components/layout/PageHeader";

const iconMap = {
  Palmtree, Building2, UtensilsCrossed, ShoppingBag, TrendingUp, Megaphone,
  FileText, Calculator, Users, Laptop, Palette, GraduationCap, HeartPulse,
  Wrench, HardHat, Truck, Headphones, ShieldCheck, Car, Sparkles, Briefcase, Globe,
};

export default function Categories() {
  const { t } = useLang();
  const count = (slug) => jobs.filter((j) => j.categorySlug === slug).length;
  return (
    <>
      <PageHeader title={t("nav_categories")} subtitle={t("browse_category")} />
      <div className="container-page py-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((cat) => {
            const Icon = iconMap[cat.icon] || Briefcase;
            return (
              <Link
                key={cat.slug}
                to={`/categories/${cat.slug}`}
                className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">{cat.name}</p>
                  <p className="text-xs text-muted-foreground">{count(cat.slug)} {t("jobs_count")}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </>
  );
}