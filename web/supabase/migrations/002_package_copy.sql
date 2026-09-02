-- Migration 002: CMS-configurable package copy (§3, §54)
-- Run in Supabase SQL Editor after 001 (or full schema.sql on fresh projects).
alter table public.job_packages add column if not exists tagline text not null default '';
alter table public.job_packages add column if not exists features text[] not null default '{}';

update public.job_packages set tagline='Standard listing', features=array['Standard listing','Search visibility','Job detail page','30 days live'] where code='BASIC';
update public.job_packages set tagline='7 days featured', features=array['Featured badge','Priority placement','Homepage featured section','7 days featured, then standard'] where code='FEATURED';
update public.job_packages set tagline='30 days featured', features=array['Priority placement','Featured badge','Highlighted card','Homepage premium section','30 days featured'] where code='PREMIUM';
