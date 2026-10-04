import "server-only";

import { createPublicReadClient } from "@/lib/supabase/server";
import { unstable_cache } from "next/cache";
import type { Lang } from "@/types";
import { fetchAnnouncements, type PublicAnnouncement } from "@/lib/repositories/announcement-banners";

/**
 * Public read-only access to the CMS content the admin writes so the public
 * site actually renders it (banners §33, translations §38, settings §54/§81).
 *
 * Everything here uses the public (anon) client, so Row Level Security governs
 * what is exposed:
 *   - banners         → only status = 'ACTIVE'   (scheduling is filtered in JS)
 *   - translations    → all rows (public read policy)
 *   - cms_settings    → public read policy (added via new migration)
 *   - system_settings → public read policy (added via new migration)
 */

// ---------------------------------------------------------------------------
// Banners
// ---------------------------------------------------------------------------

export type PublicBanner = {
  id: string;
  title: string;
  imageUrl: string;
  linkUrl: string | null;
  placement: "home_top" | "home_middle" | "home_bottom" | "jobs_sidebar";
  startsAt: string | null;
  endsAt: string | null;
};

export const PUBLIC_BANNER_PLACEMENTS = ["home_top", "home_middle", "home_bottom", "jobs_sidebar"] as const;
export type BannerPlacement = (typeof PUBLIC_BANNER_PLACEMENTS)[number];

/**
 * Raw (uncached) banner read across ALL placements.
 *
 * One query, one cache key. Previously this cached per `placement`, so four
 * placements meant four KV keys and four writes per revalidation — while
 * `app/page.tsx` calls it with no argument and filters client-side anyway.
 */
async function fetchPublicBanners(): Promise<PublicBanner[]> {
  const supabase = createPublicReadClient();

  const { data, error } = await supabase
    .from("banners")
    .select("id, title, image_url, link_url, placement, starts_at, ends_at")
    .eq("status", "ACTIVE")
    .order("created_at", { ascending: true });

  if (error) throw new Error(`PUBLIC_BANNERS_FAILED: ${error.message}`);

  const rawRows = (data ?? []) as {
    id: string;
    title: string;
    image_url: string;
    link_url: string | null;
    placement: PublicBanner["placement"];
    starts_at: string | null;
    ends_at: string | null;
  }[];

  const now = Date.now();
  return rawRows
    .filter((b) => {
      const start = b.starts_at ? new Date(b.starts_at).getTime() : null;
      const end = b.ends_at ? new Date(b.ends_at).getTime() : null;
      if (start && start > now) return false;
      if (end && end < now) return false;
      return true;
    })
    .map((b) => ({
      id: b.id,
      title: b.title,
      imageUrl: b.image_url,
      linkUrl: b.link_url,
      placement: b.placement,
      startsAt: b.starts_at,
      endsAt: b.ends_at,
    }));
}

/**
 * Active banners (all placements). Cached for 120s.
 *
 * NOTE: intentionally no `tags` — see the note on `getPublicAnnouncements`.
 */
const getCachedBanners = unstable_cache(
  async (): Promise<PublicBanner[]> => fetchPublicBanners(),
  ["public-banners-v2"],
  { revalidate: 120 }
);

/**
 * Returns active banners, optionally narrowed to one placement. Narrowing
 * happens in JS over the already-cached list, so it costs no extra KV operation.
 */
export async function getPublicBanners(placement?: BannerPlacement): Promise<PublicBanner[]> {
  const all = await getCachedBanners();
  return placement ? all.filter((b) => b.placement === placement) : all;
}

// ---------------------------------------------------------------------------
// Translations (i18n overrides)
// ---------------------------------------------------------------------------

/**
 * Returns DB translation overrides keyed by language, merging the optional
 * `namespace.` prefix down to a flat key so it can override the static
 * dictionary in `@/lib/i18n/translations`. Later rows win (created order).
 * Only rows whose value is non-empty are included.
 *
 * NOTE: intentionally no `tags` — see the note on `getPublicAnnouncements`.
 */
export const getPublicTranslations = unstable_cache(
  async (): Promise<Record<Lang, Record<string, string>>> => fetchTranslations(),
  ["public-translations-v1"],
  { revalidate: 300 }
);

/** Raw (uncached) translation read, shared with `getPublicLayoutData`. */
export async function fetchTranslations(): Promise<Record<Lang, Record<string, string>>> {
  const supabase = createPublicReadClient();
  const { data, error } = await supabase
    .from("translations")
    .select("namespace, key, value_id, value_en")
    .order("id", { ascending: true });

  if (error) throw new Error(`PUBLIC_TRANSLATIONS_FAILED: ${error.message}`);

  const id: Record<string, string> = {};
  const en: Record<string, string> = {};

  for (const row of data ?? []) {
    const flatKey = row.key;
    // DB rows use flat keys (namespace - optional marketing grouping).
    if (row.key == null) continue;
    if (row.value_id) id[flatKey] = row.value_id;
    if (row.value_en) en[flatKey] = row.value_en;
  }

  return { id, en };
}

// ---------------------------------------------------------------------------
// Settings (cms + system; JSONB values, de-serialized to JS)
// ---------------------------------------------------------------------------

/**
 * Reads cms_settings + system_settings as a shallow merged map (system wins).
 * Cached for 300s.
 *
 * NOTE: intentionally no `tags` — see the note on `getPublicAnnouncements`.
 */
export const getPublicSettings = unstable_cache(
  async (): Promise<Record<string, unknown>> => fetchSettings(),
  ["public-settings-v1"],
  { revalidate: 300 }
);

/** Raw (uncached) merged settings read, shared with `getPublicLayoutData`. */
export async function fetchSettings(): Promise<Record<string, unknown>> {
  const supabase = createPublicReadClient();
  const [cmsRes, sysRes] = await Promise.all([
    supabase.from("cms_settings").select("key, value"),
    supabase.from("system_settings").select("key, value"),
  ]);

  const merged: Record<string, unknown> = {};
  for (const res of [cmsRes, sysRes]) {
    if (res.error) continue; // settings are optional — never throw for these
    for (const row of res.data ?? []) merged[row.key] = row.value;
  }
  return merged;
}

// ---------------------------------------------------------------------------
// Combined layout payload (Workers KV read-budget optimisation)
// ---------------------------------------------------------------------------

/**
 * Everything the root layout needs on EVERY page, served from ONE cache entry.
 *
 * The layout previously called three cached functions (translations, settings,
 * announcements), which cost 3 Workers KV operations per request — and on the
 * **Workers Free plan only 1 KV operation per invocation is allowed**, so a
 * single render was over budget. Composing them into one cached entry brings a
 * page render down to a single KV read, which fits the Free-plan limit.
 *
 * `lang` is part of the cache key because announcements are language-resolved.
 * Cached for 120s (the shortest of the three TTLs it replaces), so admin CMS
 * edits still appear within ~2 minutes exactly as before — no staleness change.
 */
export const getPublicLayoutData = unstable_cache(
  async (
    lang: Lang = "id"
  ): Promise<{
    translations: Record<Lang, Record<string, string>>;
    settings: Record<string, unknown>;
    announcements: PublicAnnouncement[];
  }> => {
    const [translations, settings, announcements] = await Promise.all([
      fetchTranslations(),
      fetchSettings(),
      fetchAnnouncements(lang),
    ]);
    return { translations, settings, announcements };
  },
  ["public-layout-data-v1"],
  { revalidate: 120 }
);

/** Thin typed helper: read the JSONB value a known key and parse primitives. */
export function settingString(settings: Record<string, unknown>, key: string, fallback = ""): string {
  let v = settings[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v === "string") {
    // JSONB strings may come back wrapped in double-quotes — strip them.
    const trimmed = v.trim();
    if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
      try { v = JSON.parse(trimmed); } catch { /* fall through */ }
    }
    return typeof v === "string" ? v : fallback;
  }
  return JSON.stringify(v);
}