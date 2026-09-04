-- Migration 004: moderation "request changes" state (§29)
-- Run in Supabase SQL Editor (after 001-003) — adds CHANGES_REQUESTED to job_status.
alter type public.job_status add value if not exists 'CHANGES_REQUESTED';
