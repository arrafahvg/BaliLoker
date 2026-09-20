# BaliKerja Deploy Tracker — Staging → Production promotion ledger

**Rule (owner workflow, started 2026-09-09):**

1. **Every push to `staging` MUST add an entry** below (newest first): date, commit hash(es), what changed. `PENDING` status.
2. When the change is **pushed to production (`main`)**, **DELETE the entry** from this file (that's the "update" — gone from staging-pending means live in production).
3. Only commits on `staging` that are not yet on `main` are listed. Use `git log origin/main..staging --oneline` to verify.
4. Never push `staging` locally with `vercel --prod` — production deploys come from the `main` branch only (git-based).

---

---

## On staging — PENDING production promotion

*(empty — the job-poster + job-detail mobile fixes release was promoted to production on 2026-09-20, commit `48b878e` (staging tip) merged into `main`.)*

> ⚠️ **Production database action required for the 2026-09-20 release:** it adds
> `web/supabase/migrations/022_job_posters.sql`. Run it on the **production**
> Supabase project (`gahusuyqowyruuxinbcl`).
>
> Until it runs: the optional poster field on `/post-job` fails with a storage error
> (`Bucket not found: posters`) and `jobs.poster_url` cannot be written, so no poster
> renders on `/jobs/[slug]`. Everything else in that release is CSS/layout only
> (mobile overflow fixes) and needs no DB work.

> ⚠️ **Production database action required for the earlier CV Maker release:** it adds
> `web/supabase/migrations/018_cv_maker.sql`, `019_free_checkout.sql` and
> `020_cv_photos_bucket.sql`. Run them on the **production** Supabase project
> (`gahusuyqowyruuxinbcl`) in that order.
>
> Until they run: `/cv` renders but cannot create a CV, free/100%-discount checkouts are
> unavailable in `settleZeroTotalPayment`, and CV photo uploads return `PHOTO_UPLOAD_FAILED`.
> Job posting, paid job-post payments, refunds and moderation are **unaffected** (they do not
> touch the new tables/columns).

---

## Promoted to production

*(empty — entries are deleted from the pending table above once pushed to `main`; nothing to keep here)*
