-- ===========================================================================
-- 031 - Correct the listing duration in the published FAQ
-- ===========================================================================
-- Migration 030 moved every package from 30 to 90 days, which left three places
-- still promising employers 30:
--
--   1. The Midtrans payment description (midtrans_description_paragraph.txt,
--      updated in the repo) - the text Midtrans shows a buyer at checkout.
--   2. The built-in fallback FAQ (components/legal/legal-view.tsx, updated in
--      the repo) - only rendered when the cms_pages row is missing.
--   3. The LIVE cms_pages row for the faq page, which is what /faq actually
--      renders. This one cannot be fixed by editing a seed: the legal seed uses
--      on-conflict-do-nothing precisely so admin-edited content is never
--      overwritten, so re-seeding would have left the stale 30-day copy live.
--      Hence this targeted update of just the duration sentences.
--
-- IMPLEMENTATION NOTE - a previous version of this file assigned body_id twice
-- and body_en twice in one UPDATE ... SET, which PostgreSQL rejects outright:
--     ERROR: 42601: multiple assignments to same column "body_id"
-- A single UPDATE can only mention a column once, so the two replacements per
-- column are chained instead: the outer replace() wraps an inner replace() over
-- the same column, producing one assignment each.
--
-- Only those exact sentences are rewritten. If an admin edited the FAQ around
-- them, the surrounding text is preserved; if they replaced those exact
-- sentences with something else the row is left untouched (replace is a no-op).
--
-- Idempotent: after the first run the patterns no longer match, so a re-run is a
-- no-op (the where clause excludes the row entirely).
-- ===========================================================================

update public.cms_pages
set
  body_id = replace(
              replace(body_id,
                'Paket dimulai dari Rp5.000 dengan masa tayang 30 hari.',
                'Paket dimulai dari Rp5.000 dengan masa tayang 90 hari.'),
              'lowongan tayang sesuai durasi paket (umumnya 30 hari).',
              'lowongan tayang sesuai durasi paket (umumnya 90 hari).'
            ),
  body_en = replace(
              replace(body_en,
                'Packages are available at a cheap price with a 30-day listing window.',
                'Packages are available at a cheap price with a 90-day listing window.'),
              'the listing runs for the package duration (usually 30 days).',
              'the listing runs for the package duration (usually 90 days).'
            ),
  updated_at = now()
where slug = 'faq'
  and (body_id like '%tayang 30 hari%'
       or body_en like '%30-day listing window%'
       or body_id like '%umumnya 30 hari%'
       or body_en like '%usually 30 days%');
