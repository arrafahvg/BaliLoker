-- 008: Closed jobs stay publicly readable (detail pages show "closed" state)
-- until they are archived (REMOVED) by the 90-day retention job.
drop policy if exists "public read closed jobs" on public.jobs;
create policy "public read closed jobs" on public.jobs
  for select using (status = 'EXPIRED');
