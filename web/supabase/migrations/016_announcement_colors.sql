-- 016: Announcement marquee custom colors — admin can override the ticker's
-- background and text color per announcement (blank = use the style preset).

alter table public.announcement_banners add column if not exists bg_color   text;
alter table public.announcement_banners add column if not exists text_color text;