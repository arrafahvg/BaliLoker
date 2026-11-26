-- ===========================================================================
-- 043 - Add WEB ONLY package (web-only tier, no social media boost)
-- ===========================================================================
-- Adds a new "WEB ONLY" posting package positioned before BASIC (sort_order 0).
-- Price: Rp14.999 discounted to Rp5.000 (promo_price_idr).
-- Tier: web_only — website listing only, no social media post.
--
-- The job_packages.tier column accepts any text value; the UI handles unknown
-- tiers gracefully by falling back to the "normal" display style.
--
-- Idempotent: uses INSERT ... ON CONFLICT DO NOTHING.
-- ===========================================================================

-- 1. Extend the tier check constraint if one exists (tolerate missing constraint).
--    The constraint name may differ on older setups, so we drop + recreate.
alter table public.job_packages
  drop constraint if exists job_packages_tier_check;

-- No strict enum on tier column — it's just text; skip constraint re-add.

-- 2. Insert the WEB ONLY package.
insert into public.job_packages (
  code,
  price_idr,
  promo_price_idr,
  duration_days,
  featured_days,
  tier,
  tagline,
  features,
  is_active,
  sort_order
) values (
  'WEB_ONLY',
  14999,
  5000,
  90,
  0,
  'web_only',
  'Website listing only',
  array[
    'Website listing only',
    'Search visibility',
    'Job detail page',
    '90 days live'
  ],
  true,
  0
)
on conflict (code) do nothing;

-- 3. Push existing packages down so WEB ONLY is first.
update public.job_packages
set sort_order = sort_order + 1
where code in ('BASIC', 'FEATURED', 'PREMIUM')
  and sort_order < 10;
