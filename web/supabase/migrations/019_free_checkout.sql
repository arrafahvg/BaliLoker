-- ===========================================================================
-- 019 — Free checkout / 100% discount (gateway bypass)
-- ===========================================================================
-- Spec: docs/BALI_KERJA_CV_MAKER_SPEC.md §6 (money rules).
--
-- Owner requirement: a product may be free (price 0) or carry a 100% discount,
-- and the customer must be able to complete checkout without the payment
-- gateway ever being called. The application decides this — when the computed
-- total is 0 the order is settled internally and only then written to the
-- database as PAID.
--
-- Two schema changes make that expressible and auditable:
--   1. promo_percent may now be 100 (previously capped at 99).
--   2. payments.is_free marks internally-settled zero-total orders so they can
--      be excluded from gateway reconciliation and never refunded via Midtrans.
--
-- promo_price_idr = 0 already satisfies the existing `0 <= promo < price`
-- constraint, so a free price can also be expressed that way.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. Allow a 100% promo on job packages.
--    The original inline CHECK has an auto-generated name, so it is discovered
--    from the catalogue instead of assuming a name (a wrong DROP would leave the
--    old < 100 rule in force and silently reject 100% discounts).
-- ---------------------------------------------------------------------------
do $$
declare c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.job_packages'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%promo_percent%'
  loop
    execute format('alter table public.job_packages drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.job_packages
  add constraint job_packages_promo_percent_range
  check (promo_percent is null or (promo_percent > 0 and promo_percent <= 100));

-- ---------------------------------------------------------------------------
-- 2. Same for the CV product (migration 018).
-- ---------------------------------------------------------------------------
do $$
declare c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.cv_products'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%promo_percent%'
  loop
    execute format('alter table public.cv_products drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.cv_products
  add constraint cv_products_promo_percent_range
  check (promo_percent is null or (promo_percent > 0 and promo_percent <= 100));

-- ---------------------------------------------------------------------------
-- 3. Mark internally-settled zero-total orders.
--    amount_idr is already allowed to be 0 (`check (amount_idr >= 0)`).
--    A free order carries provider='internal', amount_idr=0, status='PAID',
--    is_free=true and no provider_ref / transaction_id — so the reconciliation
--    and refund paths (§77–78) can skip it explicitly.
-- ---------------------------------------------------------------------------
alter table public.payments
  add column if not exists is_free boolean not null default false;

create index if not exists idx_payments_free on public.payments(is_free) where is_free is true;