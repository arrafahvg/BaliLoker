# BaliKerja Deploy Tracker — Staging → Production promotion ledger

**Rule (owner workflow, started 2026-09-09):**

1. **Every push to `staging` MUST add an entry** below (newest first): date, commit hash(es), what changed. `PENDING` status.
2. When the change is **pushed to production (`main`)**, **DELETE the entry** from this file (that's the "update" — gone from staging-pending means live in production).
3. Only commits on `staging` that are not yet on `main` are listed. Use `git log origin/main..staging --oneline` to verify.
4. Never push `staging` locally with `vercel --prod` — production deploys come from the `main` branch only (git-based).

---

## On staging — PENDING production promotion

- **2026-09-15** — `cf1ce9c` **fix(seo):** sitemap XML escaping + canonical company slugs (+ legacy 308s), real 404/308 statuses (root loading.tsx removed, per-page Suspense skeletons), job-card SSR fix, GSC verification meta tag. `ae44f31` **feat(ux):** client-side branded route-loading overlay (V3). Latest: **feat(ux):** transparent overlay style. These three will be promoted to `main` in the same session; ledger cleared on promotion. `PENDING`

---

## Promoted to production

*(empty — entries are deleted from the pending table above once pushed to `main`; nothing to keep here)*
