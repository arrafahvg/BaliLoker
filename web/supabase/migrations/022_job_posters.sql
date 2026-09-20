-- ===========================================================================
-- 022 — Optional job poster image (employer-uploaded flyer/poster)
-- ===========================================================================
-- Employers may attach ONE poster image to a job posting (max 5 MB,
-- JPG/PNG/WebP). It is optional: a job without a poster behaves exactly as
-- before. The image is shown on /jobs/[slug] and opens in a lightbox when
-- tapped.
--
-- The object is stored in the PUBLIC `posters` bucket because the job detail
-- page renders it from its URL. Uploads go through POST /api/upload with the
-- service role, which validates MIME type, magic bytes and size, so no
-- anon/authenticated insert policy is granted here.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ===========================================================================

alter table public.jobs add column if not exists poster_url text;

insert into storage.buckets (id, name, public)
values ('posters', 'posters', true)
on conflict (id) do nothing;

-- Public read (needed to render the poster on the public job page).
drop policy if exists "public read job posters" on storage.objects;
create policy "public read job posters" on storage.objects
  for select using (bucket_id = 'posters');
