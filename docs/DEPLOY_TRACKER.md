# BaliKerja Deploy Tracker — Staging → Production promotion ledger

**Rule (owner workflow, started 2026-09-09):**

1. **Every push to `staging` MUST add an entry** below (newest first): date, commit hash(es), what changed. `PENDING` status.
2. When the change is **pushed to production (`main`)**, **DELETE the entry** from this file (that's the "update" — gone from staging-pending means live in production).
3. Only commits on `staging` that are not yet on `main` are listed. Use `git log origin/main..staging --oneline` to verify.
4. Never push `staging` locally with `vercel --prod` — production deploys come from the `main` branch only (git-based).

---

## On staging — PENDING production promotion

| Date | Commit(s) | What | Status |
|------|-----------|------|--------|
| 2026-09-09 | `4b06245` | BUILD_TRACKER: staging 404 RESOLVED entry (preview `NEXT_PUBLIC_SITE_URL` missing `https://` caused `Invalid URL` build failure; fixed via Vercel CLI, verified 200) | PENDING |
| 2026-09-09 | `e9c74c1` | (empty) trigger commit for the staging preview deploy that fixed staging | PENDING |
| 2026-09-09 | `91a2de3` | BUILD_TRACKER: pinned staging 404 to missing-supabase-env build failure + owner deploy runbook; root `vercel.json` accuracy note | PENDING |
| 2026-09-09 | `9551529` | BUILD_TRACKER: recorded staging 404 `DEPLOYMENT_NOT_FOUND` diagnosis + owner deploy runbook | PENDING |

*(No application-code changes pending — all four are documentation/tracker commits.)*

---

## Promoted to production

*(empty — entries are deleted from the pending table above once pushed to `main`; nothing to keep here)*
