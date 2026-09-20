# BaliKerja Deploy Tracker — Staging → Production promotion ledger

**Rule (owner workflow, started 2026-09-09):**

1. **Every push to `staging` MUST add an entry** below (newest first): date, commit hash(es), what changed. `PENDING` status.
2. When the change is **pushed to production (`main`)**, **DELETE the entry** from this file (that's the "update" — gone from staging-pending means live in production).
3. Only commits on `staging` that are not yet on `main` are listed. Use `git log origin/main..staging --oneline` to verify.
4. Never push `staging` locally with `vercel --prod` — production deploys come from the `main` branch only (git-based).

---

---

## On staging — PENDING production promotion

- **2026-09-20 — poster width overflow fix** — `PENDING` — fix(job-detail): mobile single-column overflow after the poster feature — `min-w-0` added to both children of the `lg:grid-cols-[1fr_340px]` grid (poster `<img>` min-content otherwise widened the track past the viewport), plus `break-words` on title/description/Section items for unbreakable employer text. No DB changes required.


- **2026-09-20 — mobile overflow fix** — `PENDING` — fix(job-detail): `/jobs/[slug]` info grid overflowed horizontally on mobile (grid items defaulted to `min-width:auto`, long values like salary pushed the 2-column grid past the viewport). `min-w-0` added to the `DetailRow` root (`web/components/jobs/job-detail-view.tsx` + mirrored in `src/pages/JobDetail.jsx`). No DB changes required.


- **2026-09-20 — `ff93994`** — `PENDING` — feat(post-job): optional job poster upload (JPG/PNG/WebP, max 5 MB) on the post-job form; poster renders on `/jobs/[slug]` and opens in a lightbox. ⚠️ **Requires migration `web/supabase/migrations/022_job_posters.sql` on the staging Supabase project** (adds `jobs.poster_url` + the public `posters` Storage bucket) — until it runs, uploads fail and posters never render.
- **2026-09-20 — tap-to-expand info cards** — `PENDING` — fix(job-detail): `/job/*` info cards keep one-line ellipsis on mobile; tapping a clipped card expands the full value (chevron + hover/active feedback, only when actually clipped). No DB changes required.

> ⚠️ **Production database action required for that release:** it adds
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
