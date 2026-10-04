import "server-only";

import { createPublicReadClient } from "@/lib/supabase/server";
import { unstable_cache } from "next/cache";
import type { Lang } from "@/types";

/**
 * Public read-only access to the announcement marquee (§33-adjacent, run as a
 * running-text ticker at the top of the site). Managed from
 * /admin/cms/announcements so admin can push short promos / notices.
 *
 * Uses the public (anon) client; RLS exposes only is_active rows, and the
 * optional scheduling window is filtered in JS here.
 */

export type PublicAnnouncement = {
  id: string;
  text: string; // resolved for the requested language
  linkUrl: string | null;
  speed: "slow" | "normal" | "fast";
  style: "default" | "highlight" | "urgent";
  bgColor: string | null;
  textColor: string | null;
};

export const ANNOUNCEMENT_SPEEDS: string[] = ["slow", "normal", "fast"];
export const ANNOUNCEMENT_STYLES: string[] = ["default", "highlight", "urgent"];

/** #rgb, #rgba, #rrggbb or #rrggbbaa. */
export function isHexColor(v: string | null | undefined): v is string {
  return typeof v === "string" && /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v.trim());
}

/**
 * Raw (uncached) announcement read, resolving the text for one language.
 *
 * Why this is separate from the cached wrapper below: the root layout needs
 * translations + settings + announcements together, and serving them from ONE
 * cache entry costs 1 Workers KV operation per request instead of 3. On the
 * Workers Free plan only 1 KV operation per invocation is permitted, so that
 * difference decides whether the cache functions at all.
 *
 * Exported so `public-content.ts` can compose it into `getPublicLayoutData`
 * without duplicating the query.
 */
export async function fetchAnnouncements(lang: Lang = "id"): Promise<PublicAnnouncement[]> {
  const supabase = createPublicReadClient();

  const { data, error } = await supabase
    .from("announcement_banners")
    .select("id, text_id, text_en, link_url, speed, style, bg_color, text_color, starts_at, ends_at")
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  // Graceful degradation: if the table isn't provisioned yet (migration not yet
  // applied to this Supabase project), return no announcements instead of
  // breaking the entire site render (matches getPublicSettings behaviour).
  if (error) return [];

  const now = Date.now();
  const rows = (data ?? []) as {
    id: string;
    text_id: string;
    text_en: string | null;
    link_url: string | null;
    speed: string;
    style: string;
    bg_color: string | null;
    text_color: string | null;
    starts_at: string | null;
    ends_at: string | null;
  }[];

  const result: PublicAnnouncement[] = [];
  for (const row of rows) {
    const start = row.starts_at ? new Date(row.starts_at).getTime() : null;
    const end = row.ends_at ? new Date(row.ends_at).getTime() : null;
    if (start && start > now) continue;
    if (end && end < now) continue;
    const text = (lang === "en" && row.text_en?.trim()) ? row.text_en.trim() : row.text_id.trim();
    if (!text) continue;
    result.push({
      id: row.id,
      text,
      linkUrl: row.link_url || null,
      speed: ANNOUNCEMENT_SPEEDS.includes(row.speed) ? (row.speed as "slow" | "normal" | "fast") : "normal",
      style: ANNOUNCEMENT_STYLES.includes(row.style) ? (row.style as "default" | "highlight" | "urgent") : "default",
      bgColor: isHexColor(row.bg_color) ? row.bg_color : null,
      textColor: isHexColor(row.text_color) ? row.text_color : null,
    });
  }
  return result;
}

/**
 * Returns active announcements. Cached for 120s. Lang is part of the cache key.
 *
 * NOTE: intentionally no `tags`. Nothing in the app calls `revalidateTag`
 * (all 124 invalidations use `revalidatePath`), yet OpenNext still performs
 * `hasBeenRevalidated` + `isStale` on the tag cache for every read of any
 * cache entry that declares tags — 2 extra Workers KV reads per call that can
 * never invalidate anything. `NEXT_TAG_CACHE_KV` was showing 45.46k reads vs
 * the incremental cache's 8.35k, which was entirely this overhead.
 */
export const getPublicAnnouncements = unstable_cache(
  async (lang: Lang = "id"): Promise<PublicAnnouncement[]> => fetchAnnouncements(lang),
  ["announcements-v1"],
  { revalidate: 120 }
);
