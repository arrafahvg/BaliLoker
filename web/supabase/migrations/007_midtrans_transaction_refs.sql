-- Migration 007: persist Midtrans transaction identifiers on payments (§6, §77, §78)
-- Run in Supabase SQL Editor on an existing live project (schema.sql covers fresh setups).
-- provider_ref   : the Snap session token returned by POST /snap/v1/transactions
--                  (used as the refund/status reference for Snap-created transactions)
-- transaction_id : Midtrans' real transaction id, captured from status/webhook
--                  (the correct key for later /v2 status + refund calls).
alter table public.payments add column if not exists provider_ref text;
alter table public.payments add column if not exists transaction_id text;