# Builds web/supabase/production-setup.sql as the concatenation of schema.sql
# plus the numbered migrations, with a banner header. Run: powershell -File build-prod-sql.ps1
$root = "c:\Users\user\Documents\BaliLoker\web\supabase"
$out  = Join-Path $root "production-setup.sql"

$header = @'
-- ==============================================================================
-- BaliKerja - PRODUCTION database one-shot setup
-- ------------------------------------------------------------------------------
-- Created 2026-09-09. Paste this ENTIRE file into the target (fresh) project's
-- Supabase SQL Editor and run it once, in order. It is the concatenation of:
--   web/supabase/schema.sql                       (base schema + everything + seed)
--   web/supabase/migrations/002_package_copy.sql
--   web/supabase/migrations/003_automation.sql    (self-guarding; safe without pg_cron)
--   web/supabase/migrations/004_moderation_requests.sql
--   web/supabase/migrations/005_risk_flags.sql
--   web/supabase/migrations/007_midtrans_transaction_refs.sql
--   web/supabase/migrations/008_closed_jobs.sql
--   web/supabase/migrations/009_companies_public_read.sql
--   web/supabase/migrations/010_announcement_banners.sql
--   web/supabase/migrations/011_web_apply_cv.sql
--   web/supabase/migrations/012_apply_contact_optional.sql
--   web/supabase/migrations/013_package_promo.sql
--   web/supabase/migrations/014_settings_rls.sql
--   web/supabase/migrations/015_legal_pages_seed.sql
--   web/supabase/migrations/016_announcement_colors.sql
--   web/supabase/migrations/017_banners_public_read.sql
--   web/supabase/migrations/022_job_posters.sql   (job poster image + `posters` bucket)
--   web/supabase/migrations/023_events.sql        (community events hub + public read RLS)
--   web/supabase/migrations/024_event_maps_url.sql (optional Google Maps link per event)
--   web/supabase/migrations/025_job_extra_titles.sql (multi-role titles + rebuilt search vector)
--   web/supabase/migrations/026_job_multiple_categories.sql (multiple categories per job)
--   web/supabase/migrations/027_location_areas_enrichment.sql (enriched regency sub-area lists)
--   web/supabase/migrations/028_event_end_date.sql  (optional multi-day event end date)
--   web/supabase/migrations/029_categories_enrichment.sql (bilingual names, 12 new Bali categories, drop internship + remote)
--   web/supabase/migrations/030_package_duration_90.sql   (packages run 90 days + grandfather live jobs)
--   web/supabase/migrations/031_faq_duration_copy.sql     (fix stale 30-day FAQ copy)
--   web/supabase/migrations/032_faq_duration_copy_en.sql  (English FAQ sentence 031 missed)
--   web/supabase/migrations/033_next_cache_supabase.sql  (Next.js ISR cache moved off Workers KV)
--   web/supabase/migrations/034_job_skills_search.sql    (folds jobs.skills into search_vector via IMMUTABLE wrapper)
--   web/supabase/migrations/035_search_jobs_rpc.sql      (one search RPC: filter, rank, paginate in SQL)
--   web/supabase/migrations/036_job_extra_titles_10.sql   (raise extra-titles cap from 5 to 10)
--   web/supabase/migrations/037_job_multi_type_location.sql (multiple job types + multiple locations per posting)
--   web/supabase/migrations/038_search_jobs_multi_filter.sql (fix multi-type + multi-location filtering in search RPC)
--   web/supabase/migrations/039_search_jobs_area_branches.sql (filter by areas on any selected branch)
--   web/supabase/migrations/040_search_jobs_branch_count.sql (return exact branch count for job cards)
--
-- After running, still do the NON-SQL steps:
--   1) Authentication > Users > Add user (your admin email/password) to create the
--      auth.users row, then grab its UUID.
--   2) Run web/supabase/seed_admin.sql with that UUID to create the app admin row.
--   3) Set the Production env vars in Vercel (see docs/BUILD_TRACKER.md runbook).
--
-- Idempotent: safe to re-run. Keep this in sync when migrations change.
-- ==============================================================================

'@

$header = $header -replace "`r`n", "`n"

# Rebuild from scratch each time.
Remove-Item $out -ErrorAction SilentlyContinue
Set-Content -Path $out -Value $header -Encoding UTF8 -NoNewline
Add-Content -Path $out -Value $("`n/* =============================== schema.sql =============================== */") -Encoding UTF8
Get-Content (Join-Path $root "schema.sql") | Add-Content -Path $out -Encoding UTF8

foreach ($f in @(
  '002_package_copy', '003_automation', '004_moderation_requests', '005_risk_flags',
  '007_midtrans_transaction_refs', '008_closed_jobs', '009_companies_public_read',
  '010_announcement_banners', '011_web_apply_cv', '012_apply_contact_optional',
  '013_package_promo', '014_settings_rls', '015_legal_pages_seed', '016_announcement_colors',
  '017_banners_public_read', '022_job_posters', '023_events', '024_event_maps_url', '025_job_extra_titles', '026_job_multiple_categories', '027_location_areas_enrichment', '028_event_end_date', '029_categories_enrichment', '030_package_duration_90', '031_faq_duration_copy', '032_faq_duration_copy_en', '033_next_cache_supabase', '034_job_skills_search', '035_search_jobs_rpc', '036_job_extra_titles_10', '037_job_multi_type_location', '038_search_jobs_multi_filter', '039_search_jobs_area_branches', '040_search_jobs_branch_count')) {
  Add-Content -Path $out -Value $("`n/* ========================== migrations/$f.sql ========================== */") -Encoding UTF8
  Get-Content (Join-Path $root "migrations\$f.sql") | Add-Content -Path $out -Encoding UTF8
}

Write-Output ("Wrote " + $out + " (" + ((Get-Content $out | Measure-Object -Line).Lines) + " lines)")