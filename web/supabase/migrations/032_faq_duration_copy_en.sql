-- ===========================================================================
-- 031b - Fix the remaining English FAQ sentence missed by 031
-- ===========================================================================
-- 031 chained two replacements per column and ran cleanly, but one English
-- pattern never matched, so one stale "30-day" sentence survived in body_en.
--
-- Root cause: the live English FAQ does not use the wording 031 searched for.
-- 031 looked for:
--     'Packages are available at a cheap price with a 30-day listing window.'
-- but the live row actually says:
--     'Packages start from IDR 5,000 with a 30-day listing window.'
-- That sentence comes from an admin translation (it names the exact price in
-- IDR, unlike the Indonesian original which says "Rp5.000"), so the fallback
-- copy in components/legal/legal-view.tsx is not a faithful source for it.
--
-- This statement targets that exact sentence only. The Indonesian side and the
-- second English sentence ("usually 30 days") were already fixed by 031 and
-- are deliberately NOT touched here.
--
-- Idempotent: after the first run the pattern no longer matches.
-- ===========================================================================

update public.cms_pages
set body_en = replace(
              body_en,
              'Packages start from IDR 5,000 with a 30-day listing window.',
              'Packages start from IDR 5,000 with a 90-day listing window.'
            ),
    updated_at = now()
where slug = 'faq'
  and body_en like '%Packages start from IDR 5,000 with a 30-day listing window.%';
