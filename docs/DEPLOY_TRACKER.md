# BaliKerja Deploy Tracker — Staging → Production promotion ledger

**Rule (owner workflow, started 2026-09-09):**

1. **Every push to `staging` MUST add an entry** below (newest first): date, commit hash(es), what changed. `PENDING` status.
2. When the change is **pushed to production (`main`)**, **DELETE the entry** from this file (that's the "update" — gone from staging-pending means live in production).
3. Only commits on `staging` that are not yet on `main` are listed. Use `git log origin/main..staging --oneline` to verify.
4. Never push `staging` locally with `vercel --prod` — production deploys come from the `main` branch only (git-based).

---

---

## On staging — PENDING production promotion

- **2026-09-22 — Cloudflare 1102 mitigation + events i18n/mobile follow-ups.**
  `da7500f` (events success-dialog mobile overflow/popup fix),
  `7f94897` (1102 mitigation: job-list payload slimming, query caps, scoped
  middleware, KV incremental + tag caches, observability), `94e48d8`
  (staging hotfix: `cookies()` inside `unstable_cache` → `createPublicReadClient`,
  applies to staging AND must go to production to avoid the regression),
  `b71d696` (BUILD_TRACKER follow-up), `36011ec`
  (events full ID/EN translations + free-submission CTA moved to bottom of
  /events). `web/.env.local` still points at production Supabase — watch when
  testing locally.

*(empty — the Community Events hub release (`925829a`, follow-up `3cc92b3`) was promoted to production on 2026-09-21, staging tip `8296d21` merged into `main`.)*

> ✅ Migration `web/supabase/migrations/023_events.sql` applied on **both** Supabase projects
> (read-only probes 2026-09-21: staging `zkmlflyxgrvplvfqwvpp` = table + 1 test row,
> production `gahusuyqowyruuxinbcl` = table, 0 rows). No pending DB migration.
>
> ⚠️ `web/.env.local` still points at the **production** Supabase project
> (`gahusuyqowyruuxinbcl`) instead of staging — check `NEXT_PUBLIC_SUPABASE_URL`
> before running anything that writes (per `docs/SUPABASE_ENVIRONMENTS.md`).

*(earlier entry)* the job-poster + job-detail mobile fixes release was promoted to production on 2026-09-20, commit `48b878e` (staging tip) merged into `main`.

> ✅ **Production database state verified 2026-09-20** — read-only REST probes against the
> production Supabase project (`gahusuyqowyruuxinbcl`) confirm every DB object these
> releases need is already present:
>
> - `jobs.poster_url` → exists (migration `022_job_posters.sql` applied)
> - public Storage buckets `posters` (022) and `cv_photos` (020) → exist, serving objects
> - tables `cv_products` + `cv_documents` (018) → exist
> - `payments.purpose` + `payments.cv_document_id` (019) → exist
>
> No pending production migration for the job-poster release or the CV Maker release.

---

## Promoted to production

*(empty — entries are deleted from the pending table above once pushed to `main`; nothing to keep here)*
