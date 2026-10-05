-- 031 DRY-RUN - read-only, safe to paste first.
-- Shows exactly what the UPDATE would change WITHOUT writing anything.
select
  slug,
  (body_id like '%tayang 30 hari%')                        as will_fix_id_duration,
  (body_id like '%umumnya 30 hari%')                       as will_fix_id_duration2,
  (body_en like '%30-day listing window%')                 as will_fix_en_duration,
  (body_en like '%usually 30 days%')                       as will_fix_en_duration2,
  -- the exact post-update text, computed but not saved:
  replace(
    replace(body_id,
      'Paket dimulai dari Rp5.000 dengan masa tayang 30 hari.',
      'Paket dimulai dari Rp5.000 dengan masa tayang 90 hari.'),
    'lowongan tayang sesuai durasi paket (umumnya 30 hari).',
    'lowongan tayang sesuai durasi paket (umumnya 90 hari).'
  ) = body_id                                              as id_would_change
from public.cms_pages
where slug = 'faq';
