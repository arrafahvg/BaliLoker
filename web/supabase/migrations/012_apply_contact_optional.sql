-- ===========================================================================
-- 012 — Make applicant email/phone optional (at least one contact required)
-- ===========================================================================

alter table public.job_seeker_applications alter column email drop not null;
alter table public.job_seeker_applications alter column phone drop not null;
