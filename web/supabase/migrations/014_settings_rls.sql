-- §014: Enable RLS + public read for cms_settings / system_settings
-- The anon client (used by getPublicSettings) was silently failing because
-- these tables had no RLS policy and no GRANT, so logo / favicon / all
-- settings were never returned to the public site.

alter table public.cms_settings       enable row level security;
alter table public.system_settings    enable row level security;

drop policy if exists "public read cms_settings" on public.cms_settings;
create policy "public read cms_settings" on public.cms_settings
  for select using (true);

drop policy if exists "public read system_settings" on public.system_settings;
create policy "public read system_settings" on public.system_settings
  for select using (true);
