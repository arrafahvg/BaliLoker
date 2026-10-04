-- ===========================================================================
-- 028 — Events: optional end date (multi-day events)
-- ===========================================================================
-- `events.event_date` is a single `date`, so a three-day job fair could only be
-- described in the free-text `content`. `end_date` adds the second bound:
--
--   end_date IS NULL  -> single-day event (exactly the old behaviour)
--   end_date = event_date -> also single-day, explicitly stated by the admin
--   end_date > event_date -> runs over several days
--
-- NULL rather than a default so the millions of single-day rows keep working
-- untouched and the UI has an unambiguous "no end date" state to render.
--
-- A check constraint enforces the invariant the form also validates: an end
-- date can never precede the start date.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ===========================================================================

alter table public.events
  add column if not exists end_date date;

-- Drop and recreate so the constraint is added exactly once even when the
-- migration is re-run (Postgres has no "add constraint if not exists").
alter table public.events
  drop constraint if exists events_end_date_after_start;

alter table public.events
  add constraint events_end_date_after_start
  check (end_date is null or end_date >= event_date);

-- The "is this event still running / already past" badge compares against
-- COALESCE(end_date, event_date); without an index this stays a seq scan on
-- the (small) events table, but the index keeps it cheap if the table grows.
create index if not exists idx_events_status_end_date on public.events(status, end_date);
