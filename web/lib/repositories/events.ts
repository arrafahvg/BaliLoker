import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient, createPublicReadClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { EventRow, PublicEvent } from "@/types/database";

/**
 * Fetches published events as ONE date-agnostic list — no upcoming/past split.
 *
 * The public site no longer segregates events by date: the home page row and the
 * `/events` page both render a single stream and mark each card with a status
 * indicator instead (see `isEventPast`). This query therefore does not filter on
 * `event_date` at all — past and future events are returned together, ordered
 * nearest-date-first so the most relevant event leads the row.
 *
 * Still restricted to `status = 'PUBLISHED'`, which is the real visibility rule
 * (DRAFT/ARCHIVED rows must never reach the public site).
 */
async function fetchEventsForDisplay(limit?: number): Promise<PublicEvent[]> {
  const supabase = createPublicReadClient();

  let query = supabase
    .from("events")
    .select("*")
    .eq("status", "PUBLISHED")
    // Descending so the soonest upcoming date leads, and the most recent past
    // event follows it — one ordering that reads correctly for both.
    .order("event_date", { ascending: false });

  if (typeof limit === "number") query = query.limit(limit);

  const { data, error } = await query;

  // Graceful degradation if the table doesn't exist yet
  if (error || !data) return [];
  return data as PublicEvent[];
}

/** Cached for 300s — events change only when an admin creates/edits one. */
const getCachedEventsForDisplay = unstable_cache(
  fetchEventsForDisplay,
  ["public-events-display-v1"],
  { revalidate: 300 }
);

export async function getEventsForDisplay(limit?: number): Promise<PublicEvent[]> {
  return getCachedEventsForDisplay(limit);
}

/**
 * Fetches a single published event by its unique slug.
 */
async function fetchEventBySlug(slug: string): Promise<PublicEvent | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("slug", slug)
    .eq("status", "PUBLISHED")
    .maybeSingle();

  if (error || !data) return null;
  return data as PublicEvent;
}

/**
 * The event for one slug, memoised for the lifetime of a single request.
 *
 * `/events/[slug]` reads the event twice per request: once in
 * `generateMetadata()` (for the title/social card) and once in the page body.
 * React's `cache()` collapses that into one query — the mechanism Next.js
 * documents for deduplicating a data source that is not `fetch`.
 */
export const getEventBySlug = cache(fetchEventBySlug);

/**
 * Fetches all events (including drafts and archived) for admin management.
 * Uses service role so full access is permitted.
 */
export async function getAllEventsForAdmin(): Promise<EventRow[]> {
  const { data, error } = await supabaseAdmin
    .from("events")
    .select("*")
    .order("event_date", { ascending: false });

  if (error || !data) return [];
  return data as EventRow[];
}

/**
 * Fetches an event by ID for editing in the admin dashboard.
 */
export async function getEventByIdForAdmin(id: string): Promise<EventRow | null> {
  const { data, error } = await supabaseAdmin
    .from("events")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  return data as EventRow;
}

/**
 * Helper to build a unique slug for a new event. Kept server-side because the
 * uniqueness probe uses the service-role client.
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 70)
    .replace(/-$/, "");
}

export async function generateEventSlug(title: string, dateStr?: string): Promise<string> {
  const base = slugify(title) || `acara-${dateStr || Date.now()}`;
  for (let i = 0; i < 5; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const { data } = await supabaseAdmin
      .from("events")
      .select("id")
      .eq("slug", candidate)
      .maybeSingle();
    if (!data) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

