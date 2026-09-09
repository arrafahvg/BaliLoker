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
| 2026-09-09 | `3b98573` | `docs/DEPLOY_TRACKER.md` promotion ledger created + BUILD_TRACKER note; **same push promoted `9551529`, `91a2de3`, `e9c74c1`, `4b06245` to production** (`staging:main` ff `2bd8c22..3b98573`) — those four entries removed per the promotion rule | PENDING |

*(No application-code changes pending — documentation/tracker commits only.)*

---

## Promoted to production

*(empty — entries are deleted from the pending table above once pushed to `main`; nothing to keep here)*
