-- 009: Public company pages (§57) — allow reading non-blacklisted companies.
drop policy if exists "public read companies" on public.companies;
create policy "public read companies" on public.companies
  for select using (not is_blacklisted);
