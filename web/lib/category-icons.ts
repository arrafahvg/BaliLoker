import type { ComponentType } from "react";
import {
  Palmtree, Building2, UtensilsCrossed, ShoppingBag, TrendingUp, Megaphone,
  FileText, Calculator, Users, Laptop, Palette, GraduationCap, HeartPulse,
  Wrench, HardHat, Truck, Headphones, ShieldCheck, Car, Sparkles, Briefcase, Globe,
} from "lucide-react";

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

export function categoryIcon(name: string) {
  return iconMap[name] ?? Briefcase;
}