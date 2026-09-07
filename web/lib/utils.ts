import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** URL slug for a company: lowercased name with single dashes (§57). */
export function companySlug(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, "-");
}