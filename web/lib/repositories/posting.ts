import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { unstable_cache } from "next/cache";
import type { JobPackage } from "@/types/database";
import type { Package } from "@/types";

/**
 * Server-side data helpers for the posting flow — packages, taxonomy, slugs.
 * (spec §3, §19–20, §39, §54). Writes use the service-role client.
 */

// ---------------------------------------------------------------------------
// Packages (§3, §54 — CMS-configurable via job_packages table)
// ---------------------------------------------------------------------------

const FALLBACK_FEATURES: Record<string, string[]> = {
  WEB_ONLY: ["Website listing only", "Search visibility", "Job detail page", "90 days live"],
  BASIC: ["Standard listing", "Search visibility", "Job detail page", "90 days live"],
  FEATURED: ["Featured badge", "Priority placement", "Homepage featured section", "7 days featured, then standard for the rest of the 90 days"],
  PREMIUM: ["Priority placement", "Featured badge", "Highlighted card", "Homepage premium section", "30 days featured"],
};

export function toUiPackage(row: JobPackage): Package {
  return {
    id: row.code,
    key: `pkg_${row.code.toLowerCase()}`,
    price: row.price_idr,
    durationDays: row.duration_days,
    featuredDays: row.featured_days,
    tier: row.tier as Package["tier"],
    tagline: row.tagline || "",
    features: row.features?.length ? row.features : (FALLBACK_FEATURES[row.code] ?? []),
    promoPrice: row.promo_price_idr ?? null,
    promoPercent: row.promo_percent ?? null,
  };
}

/** Fetches active job packages. Cached for 600s (pricing changes rarely). */
export const getActivePackages = unstable_cache(
  async (): Promise<Package[]> => {
    const { data, error } = await supabaseAdmin
      .from("job_packages")
      .select("*")
      .eq("is_active", true)
      .order("sort_order");

    if (error || !data?.length) {
      // Hard requirement: pricing comes from the DB (§54). An empty/erroring
      // table must not silently show wrong prices.
      throw new Error(`PACKAGE_LOOKUP_FAILED: ${error?.message ?? "no active packages"}`);
    }
    return data.map(toUiPackage);
  },
  ["active-packages-v1"],
  // No `tags`: nothing calls `revalidateTag`, and declaring tags makes OpenNext
  // run 2 extra Workers KV tag-cache reads per call that can never match.
  { revalidate: 600 }
);

export async function getPackageByCode(code: string): Promise<JobPackage | null> {
  const { data } = await supabaseAdmin
    .from("job_packages")
    .select("*")
    .eq("code", code)
    .eq("is_active", true)
    .single();
  return data ?? null;
}

// ---------------------------------------------------------------------------
// Taxonomy lookups
// ---------------------------------------------------------------------------

export async function getCategoryBySlug(slug: string) {
  const { data } = await supabaseAdmin
    .from("job_categories").select("id,slug,name").eq("slug", slug).eq("is_active", true).single();
  return data;
}

export async function getCategoriesBySlugs(slugs: string[]) {
  if (slugs.length === 0) return [];
  const { data } = await supabaseAdmin
    .from("job_categories").select("id,slug,name").in("slug", slugs).eq("is_active", true);
  return data ?? [];
}

export async function getJobTypeByName(name: string) {
  const { data } = await supabaseAdmin
    .from("job_types").select("id,name").eq("name", name).eq("is_active", true).single();
  return data;
}

export async function getJobTypesByNames(names: string[]) {
  if (names.length === 0) return [];
  const { data } = await supabaseAdmin
    .from("job_types").select("id,name").in("name", names).eq("is_active", true);
  return data ?? [];
}

export async function getLocationBySlug(slug: string) {
  // Accept either the slug ("badung") or the display name ("Badung") — the
  // posting wizard select submits the regency name (spec §10 UI).
  const { data: bySlug } = await supabaseAdmin
    .from("job_locations").select("id,slug,name,areas").eq("slug", slug).eq("is_active", true).maybeSingle();
  if (bySlug) return bySlug;
  const { data } = await supabaseAdmin
    .from("job_locations").select("id,slug,name,areas").ilike("name", slug).eq("is_active", true).maybeSingle();
  return data ?? null;
}

export async function getLocationsByNames(names: string[]) {
  if (names.length === 0) return [];
  const { data } = await supabaseAdmin
    .from("job_locations").select("id,slug,name,areas").in("name", names).eq("is_active", true);
  return data ?? [];
}
// ---------------------------------------------------------------------------
// Slug generation (§39 SEO URLs)
// ---------------------------------------------------------------------------

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60)
    .replace(/-$/, "");
}

export async function generateUniqueSlug(title: string, area: string): Promise<string> {
  const base = slugify(`${title}-${area}`) || `lowongan-${Date.now()}`;
  for (let i = 0; i < 5; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const { data } = await supabaseAdmin
      .from("jobs").select("id").eq("slug", candidate).maybeSingle();
    if (!data) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}
