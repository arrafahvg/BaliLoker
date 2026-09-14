import type { ComponentType } from "react";
import {
  Palmtree, Building2, UtensilsCrossed, ShoppingBag, TrendingUp, Megaphone,
  FileText, Calculator, Users, Laptop, Palette, GraduationCap, HeartPulse,
  Wrench, HardHat, Truck, Headphones, ShieldCheck, Car, Sparkles, Briefcase, Globe,
} from "lucide-react";

/** Lookup by Lucide icon **component name** (e.g. the `icon` column in job_categories). */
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
  Globe,
};

/** Lookup by category **slug** (used by jobs: job.categorySlug → same taxonomy as seed.ts / job_categories). */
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
  internship: Sparkles,
  freelance: Briefcase,
  remote: Globe,
};

export function categoryIcon(name: string) {
  // Accept both the icon component name (categories table `icon` column) and the
  // category slug (job.categorySlug); fall back to the Briefcase "freelance" icon.
  return iconMap[name] ?? categorySlugIcons[name] ?? Briefcase;
}