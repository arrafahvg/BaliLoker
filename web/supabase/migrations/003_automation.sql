-- Migration 003: Job/payment expiration automation (§48, §49)
-- Run in Supabase SQL Editor after 001/002.
--
-- This is an OPTIONAL belt-and-braces automation: the Next.js app already
-- expires due jobs via GET /api/cron/maintenance (Vercel Cron, vercel.json).
-- This migration makes the database self-expiring even if that endpoint is
-- unreachable, using the pg_cron extension (enable Database > Extensions >
-- pg_cron in the Supabase dashboard first).

-- Expiration function: PUBLISHED jobs past publication_end → EXPIRED (§48).
-- Records are kept (never deleted) for history/analytics (§48).
create or replace function public.expire_due_jobs()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  expired_count integer;
begin
  with expired as (
    update public.jobs
       set status = 'EXPIRED',
           updated_at = now()
     where status = 'PUBLISHED'
       and publication_end is not null
       and publication_end <= now()
    returning id
  )
  select count(*) into expired_count from expired;
  return expired_count;
end;
$$;

-- pg_cron schedule (hourly). Guards tolerate missing/unavailable pg_cron:
-- the inner command uses $cmd$...$cmd$ so it does not collide with the
-- outer do $$ ... $$ block.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    perform cron.schedule(
      'balikerja-expiry',
      '0 * * * *',
      $cmd$select public.expire_due_jobs();$cmd$
    );
  end if;
exception
  when others then
    raise notice 'pg_cron not scheduled (enable the extension in the dashboard): %', SQLERRM;
end $$;
