-- 017: Public read policy for the promotional `banners` table (§33).
--
-- The live project has `banners` RLS ENABLED but was missing the
-- "public read active banners" policy, so the anon client silently got
-- zero rows and home_top/home_middle/home_bottom/jobs_sidebar banners
-- never rendered even when status = 'ACTIVE' (user-tested on staging).
-- The admin CRUD is unaffected (service role bypasses RLS).
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.

drop policy if exists "public read active banners" on public.banners;
create policy "public read active banners" on public.banners
  for select using (status = 'ACTIVE');