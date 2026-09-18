-- ===========================================================================
-- 021 — CV Maker: 30-day paid access window (access expiry, NOT delete)
-- ===========================================================================
-- Owner decision (2026-09-18): a paid CV link stays usable for 30 days after
-- payment, then the link stops working (editor + download both gated in app
-- code). The row itself is NEVER deleted — the money trail
-- (payments.cv_document_id) and admin history must survive.
--
-- Design:
--   * New nullable `access_expires_at` on cv_documents. NULL = no paid access
--     window (drafts, or rows settled before this migration where the
--     backfill below could not determine a purchase time).
--   * Set to purchased_at + 30 days by markPaymentPaid() on every CV settle
--     (paid AND free/zero-total orders alike).
--   * Backfill: existing PURCHASED rows get
--     GREATEST(purchased_at, now()) + 30 days so nobody is expired
--     retroactively on deploy day. Rows with NULL purchased_at keep NULL and
--     are treated as unexpired (fail-open) until their next settle.
-- ===========================================================================

alter table public.cv_documents
  add column if not exists access_expires_at timestamptz;

create index if not exists idx_cv_documents_access_expires
  on public.cv_documents(access_expires_at);

-- Backfill purchased rows: no retroactive expiry.
update public.cv_documents
set access_expires_at = greatest(coalesce(purchased_at, now()), now()) + interval '30 days'
where status = 'PURCHASED'
  and access_expires_at is null;

comment on column public.cv_documents.access_expires_at is
  'Paid access window: purchased_at + 30 days. App code gates editor + download on this. NULL = no window (draft) — treated as unexpired. Row is never deleted on expiry.';
