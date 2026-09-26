import "server-only";

import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getBaliTodayString } from "@/lib/events/format";
import type { EventRow, PublicEvent } from "@/types/database";

export type EventCollection = {
  upcoming: PublicEvent[];
  past: PublicEvent[];
};

/**
 * Fetches all published events and separates them into upcoming and past.
 * Upcoming events are sorted chronologically (ascending).
 * Past events are sorted reverse-chronologically (descending).
 */
export async function getPublishedEvents(): Promise<EventCollection> {
  const supabase = await createClient();
  const today = getBaliTodayString();

  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("status", "PUBLISHED")
    .order("event_date", { ascending: true });

  // Graceful degradation if table doesn't exist yet
  if (error || !data) {
    return { upcoming: [], past: [] };
  }

  const rows = data as EventRow[];
  const upcoming: PublicEvent[] = [];
  const past: PublicEvent[] = [];

  for (const row of rows) {
    if (row.event_date >= today) {
      upcoming.push(row);
    } else {
      past.push(row);
    }
  }

  // Past events: newest past events first
  past.sort((a, b) => b.event_date.localeCompare(a.event_date));

  return { upcoming, past };
}

/**
 * Fetches upcoming events for display on the home page.
 * Returns empty array if none found or if table isn't migrated yet.
 */
export async function getUpcomingEvents(limit = 4): Promise<PublicEvent[]> {
  const supabase = await createClient();
  const today = getBaliTodayString();

  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("status", "PUBLISHED")
    .gte("event_date", today)
    .order("event_date", { ascending: true })
    .limit(limit);

  if (error || !data) return [];
  return data as PublicEvent[];
}

/**
 * Fetches the most recent PAST events for the home page, newest first.
 *
 * Mirrors `getUpcomingEvents` but uses `.lt(today)` instead of `.gte(today)`.
 * The strict `<` keeps the two queries mutually exclusive: an event happening
 * *today* is upcoming (see `getPublishedEvents`, which splits on `>= today`),
 * so it can never appear in both slices of the home page section.
 */
export async function getPastEvents(limit = 4): Promise<PublicEvent[]> {
  const supabase = await createClient();
  const today = getBaliTodayString();

  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("status", "PUBLISHED")
    .lt("event_date", today)
    .order("event_date", { ascending: false })
    .limit(limit);

  if (error || !data) return [];
  return data as PublicEvent[];
}

/**
 * Fetches a single published event by its unique slug.
 */
export async function getEventBySlug(slug: string): Promise<PublicEvent | null> {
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

