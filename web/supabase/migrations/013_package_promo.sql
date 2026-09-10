-- 013: Package promo pricing (owner request 2026-09-10) — optional discount
-- shown on package cards. Admin can fill ONE of:
--   promo_price_idr : exact discounted price (must be < price_idr)
--   promo_percent   : discount percentage 1-99 (final price = round(price * (100-pct)/100))
-- If both are filled the explicit promo price wins. Both NULL = no promo.
alter table public.job_packages
  add column if not exists promo_price_idr integer,
  add column if not exists promo_percent   integer;

alter table public.job_packages
  drop constraint if exists job_packages_promo_price_check;
alter table public.job_packages
  add constraint job_packages_promo_price_check
    check (promo_price_idr is null or (promo_price_idr >= 0 and promo_price_idr < price_idr));

alter table public.job_packages
  drop constraint if exists job_packages_promo_percent_check;
alter table public.job_packages
  add constraint job_packages_promo_percent_check
    check (promo_percent is null or (promo_percent > 0 and promo_percent < 100));
