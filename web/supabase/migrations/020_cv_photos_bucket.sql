-- ===========================================================================
-- 020 — CV Maker: profile photo storage bucket
-- ===========================================================================
-- Spec: docs/BALI_KERJA_CV_MAKER_SPEC.md §5 (photo is optional; max 5 MB).
--
-- The photo is stored as a PUBLIC object because the CV preview and the printed
-- PDF both render it from its URL (a signed URL would expire and break an
-- already-downloaded document). Writes happen only through the service role in
-- POST /api/cv/[token]/photo, which validates type, magic bytes and size, so no
-- anon/authenticated insert policy is granted here.
-- ===========================================================================

insert into storage.buckets (id, name, public)
values ('cv_photos', 'cv_photos', true)
on conflict (id) do nothing;

-- Public read (needed to render the photo in the editor preview and the PDF).
drop policy if exists "public read cv photos" on storage.objects;
create policy "public read cv photos" on storage.objects
  for select using (bucket_id = 'cv_photos');