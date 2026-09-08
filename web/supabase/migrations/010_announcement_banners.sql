-- 010: Announcement marquee banners — configurable running-text promos.
-- Rendered as a scrolling ticker at the very top of the public site.
-- Managed from /admin/cms/announcements. Admin CRUD uses the service role
-- (supabaseAdmin), so only a public-read RLS policy is needed (matches banners).

create table if not exists public.announcement_banners (
  id          uuid primary key default gen_random_uuid(),
  text_id     text not null,                      -- Indonesian text (ticker copy)
  text_en     text not null default '',            -- English text — blank falls back to text_id
  link_url    text,                                -- optional destination when clicked
  is_active   boolean not null default true,
  speed       text not null default 'normal',      -- slow | normal | fast
  style       text not null default 'default',     -- default | highlight | urgent
  starts_at   timestamptz,                         -- optional scheduling window
  ends_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.announcement_banners enable row level security;

create index if not exists idx_announcement_active on public.announcement_banners(is_active, starts_at, ends_at);

-- Public read: only active announcements are exposed to the site.
drop policy if exists "public read announcement banners" on public.announcement_banners;
create policy "public read announcement banners" on public.announcement_banners
  for select using (is_active);