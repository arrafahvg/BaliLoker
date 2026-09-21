-- ===========================================================================
-- 023 — Community Events (Job fairs, workshops, seminars, networking)
-- ===========================================================================
-- Events are curated by admin (free user submissions via WhatsApp/email).
-- Displayed on /events (editorial/news format), /events/[slug] (article),
-- and on the home page (hidden when 0 upcoming events exist).
--
-- Poster images use the existing public `posters` storage bucket.
-- ===========================================================================

create table if not exists public.events (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null,
  slug                text not null unique,
  organizer           text not null,
  category            text not null default 'Umum',
  event_date          date not null,
  start_time          text not null default '',
  end_time            text not null default '',
  location            text not null,
  location_address    text not null default '',
  poster_url          text,
  registration_url    text,
  registration_info   text not null default '',
  price_type          text not null default 'free',  -- 'free' | 'paid'
  price_amount        numeric not null default 0,
  summary             text not null default '',
  content             text not null default '',
  status              text not null default 'PUBLISHED', -- 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  featured            boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

alter table public.events enable row level security;

create index if not exists idx_events_status_date on public.events(status, event_date);
create unique index if not exists idx_events_slug on public.events(slug);

-- Public read: only published events are exposed on public pages.
drop policy if exists "public read published events" on public.events;
create policy "public read published events" on public.events
  for select using (status = 'PUBLISHED');
