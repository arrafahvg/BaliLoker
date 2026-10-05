-- ===========================================================================
-- 030 - Job packages run 90 days (was 30)
-- ===========================================================================
-- Every package had duration_days = 30, so a listing left the public site
-- after 30 days. Employers now get 90 days in the listings for every tier.
-- This affects the FIRST phase only: a job still becomes EXPIRED at
-- publication_end, and archiveOldClosedJobs() still keeps its closed detail
-- page for job_archive_after_days (default 90) before REMOVED. No change to
-- the expiry/archive logic was needed - only the window it aims at.
--
-- TWO PARTS, and the second is not optional:
--
-- 1. Packages 30 -> 90. This value is read at APPROVAL time by
--    moderationDates(), so it only affects jobs published from now on.
--
-- 2. Grandfather the jobs that are already live. publication_end was frozen
--    at publication_start + 30 days when each was approved, so changing the
--    package alone would leave all of them expiring on their original 30-day
--    date. They are re-based to publication_start + 90 days instead, i.e.
--    grandfathered rather than given a fresh 90 days from today.
--
--    Only PUBLISHED rows are re-based: EXPIRED / REMOVED rows carry real
--    history (and the archive schedule already ran against their dates), so
--    rewriting them would corrupt that record. Verified before writing this
--    that there were 0 EXPIRED and 0 overdue PUBLISHED rows, so nothing is
--    resurrected by the re-base.
--
-- Idempotent: the package update is conditional, and the re-base only touches
-- rows still on the original 30-day window, so a re-run is a no-op.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. Packages: 30 -> 90 days, plus the matching marketing copy.
--    features is a text[] edited per-package at /admin/packages; only the
--    entry that literally says "30 days live" is rewritten, so an admin's own
--    wording is never overwritten.
-- ---------------------------------------------------------------------------
update public.job_packages
set duration_days = 90,
    features = (
      select coalesce(array_agg(r.rewritten order by r.ord), '{}')
      from (
        select case when f = '30 days live' then '90 days live' else f end as rewritten,
               ord
        from unnest(features) with ordinality as t(f, ord)
      ) r
    ),
    updated_at = now()
where duration_days = 30;

-- ---------------------------------------------------------------------------
-- 2. Grandfather live jobs onto the 90-day window.
--
-- The guard publication_end <= publication_start + interval '31 days' is what
-- makes this safe to re-run AND what makes it a genuine grandfather rather than
-- a second extension: a row an admin has already extended past 31 days is left
-- exactly as it is.
-- ---------------------------------------------------------------------------
update public.jobs
set publication_end = publication_start + interval '90 days',
    updated_at = now()
where status = 'PUBLISHED'
  and publication_start is not null
  and publication_end is not null
  and publication_end <= publication_start + interval '31 days';
