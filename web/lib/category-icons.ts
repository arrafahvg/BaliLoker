import type { ComponentType } from "react";
import {
  Palmtree, Building2, UtensilsCrossed, ShoppingBag, TrendingUp, Megaphone,
  FileText, Calculator, Users, Laptop, Palette, GraduationCap, HeartPulse,
  Wrench, HardHat, Truck, Headphones, ShieldCheck, Car, Sparkles, Briefcase,
  Home, Flower2, Receipt, Scale, ShoppingCart, Camera, Languages, BookOpen,
  Scissors, Dumbbell, Sprout,
} from "lucide-react";

/**
 * Lookup by Lucide icon **component name** (e.g. the `icon` column in job_categories).
 *
 * `Globe` was removed with the `remote` category (migration 029) — remote work is
 * expressed by `jobs.work_mode`, not by a category.
 */
const iconMap: Record<string, ComponentType<{ className?: string }>> = {
  Palmtree,
  Building2,
  UtensilsCrossed,
  ShoppingBag,
  TrendingUp,
  Megaphone,
  FileText,
  Calculator,
  Users,
  Laptop,
  Palette,
  GraduationCap,
  HeartPulse,
  Wrench,
  HardHat,
  Truck,
  Headphones,
  ShieldCheck,
  Car,
  Sparkles,
  Briefcase,
  // Categories added in migration 029.
  Home,
  Flower2,
  Receipt,
  Scale,
  ShoppingCart,
  Camera,
  Languages,
  BookOpen,
  Scissors,
  Dumbbell,
  Sprout,
};

/**
 * Lookup by category **slug** (used by jobs: job.categorySlug → same taxonomy
 * as seed.ts / job_categories). Both maps must stay in sync: a slug missing here
 * falls back to the generic Briefcase icon on every job card without a logo,
 * which is the "everyone gets a suitcase" bug fixed in an earlier batch.
 */
const categorySlugIcons: Record<string, ComponentType<{ className?: string }>> = {
  "hospitality-tourism": Palmtree,
  "hotel-villa": Building2,
  "restaurant-fnb": UtensilsCrossed,
  retail: ShoppingBag,
  sales: TrendingUp,
  marketing: Megaphone,
  administration: FileText,
  "finance-accounting": Calculator,
  "human-resources": Users,
  "it-technology": Laptop,
  "design-creative": Palette,
  education: GraduationCap,
  healthcare: HeartPulse,
  engineering: Wrench,
  construction: HardHat,
  logistics: Truck,
  "customer-service": Headphones,
  security: ShieldCheck,
  driver: Car,
  freelance: Briefcase,
  // Added in migration 029. `internship` and `remote` were removed there.
  "property-maintenance": Home,
  housekeeping: Sparkles,
  "spa-wellness": Flower2,
  "accounting-tax": Receipt,
  "legal-compliance": Scale,
  procurement: ShoppingCart,
  "content-social-media": Camera,
  translation: Languages,
  teaching: BookOpen,
  "beauty-wellness": Scissors,
  "fitness-yoga": Dumbbell,
  agriculture: Sprout,
};

export function categoryIcon(name: string) {
  // Accept both the icon component name (categories table `icon` column) and the
  // category slug (job.categorySlug); fall back to the Briefcase "freelance" icon.
  return iconMap[name] ?? categorySlugIcons[name] ?? Briefcase;
}
