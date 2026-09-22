-- ===========================================================================
-- 024 — Events: optional Google Maps link
-- ===========================================================================
-- The public event page used to ALWAYS render a "Buka di Google Maps" button
-- pointing at an auto-generated maps search for the location text — nonsense
-- for online events ("Online via Zoom" → a Maps search for that phrase).
-- Now the button only renders when the admin explicitly sets a maps URL:
-- NULL/empty = no button.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ===========================================================================

alter table public.events
  add column if not exists maps_url text;
