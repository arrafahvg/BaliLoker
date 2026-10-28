# Local PostgreSQL test database for the BaliKerja search migrations.
#
# Creates a scratch database that mirrors the production schema (public schema
# only — the `auth` schema is stubbed) so a migration can be applied and
# exercised against REAL column names, constraints and RLS policies instead of
# being eyeballed.
#
# Usage:
#   powershell -File scripts/local-test-db.ps1            # (re)create the DB
#   powershell -File scripts/local-test-db.ps1 -Query "select 1"   # run a query
param(
  [string]$DbName = "balikerja_test",
  [string]$Query = "",
  [switch]$Keep
)

$ErrorActionPreference = "Stop"
$psql = "C:\Program Files\PostgreSQL\16\bin\psql.exe"
$env:PGPASSWORD = "postgres"
$root = Split-Path -Parent $PSScriptRoot

function Invoke-Psql {
  param([string]$Sql, [string]$Database = "postgres")
  & $psql -h localhost -U postgres -d $Database -v ON_ERROR_STOP=1 -c $Sql
}

if ($Query) {
  Invoke-Psql -Sql $Query -Database $DbName
  exit $LASTEXITCODE
}

if (-not $Keep) {
  Write-Host "Recreating database $DbName ..."
  Invoke-Psql -Sql "drop database if exists $DbName;" | Out-Null
  Invoke-Psql -Sql "create database $DbName;" | Out-Null
}

# The roles and the `auth` schema stub. `auth.uid()` is referenced by the admin
# RLS policies in schema.sql, and `public.admins` references `auth.users`; stubs
# for both are enough to create the schema locally.
Invoke-Psql -Sql @"
create extension if not exists pgcrypto with schema public;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key default gen_random_uuid());
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text not null, public boolean not null default false);
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text not null, name text not null);
create or replace function auth.uid() returns uuid language sql stable as `$$ select null::uuid `$$;
do `$$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end `$$;
grant usage on schema public to anon, authenticated;
"@ -Database $DbName

Write-Host "Applying supabase/schema.sql ..."
& $psql -h localhost -U postgres -d $DbName -v ON_ERROR_STOP=1 -f (Join-Path $root "supabase\schema.sql") | Out-Null

Write-Host "Done. Database '$DbName' is ready."
