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
| 2026-09-10 | `460b5cf`, `09d8634`, `b144dfe`, `762cb97` | Admin job management link: admin can copy `/manage/job/{token}` from `/admin/jobs` dropdown (feat) + i18n fix: language toggle on `/manage/job/[token]` now triggers `router.refresh()` so server components re-render in the toggled language (setLang sets cookie synchronously) | PENDING |
| 2026-09-10 | `35b3f10` | Package promo pricing (migration 013: promo_price_idr/promo_percent on job_packages; shared resolver; promo on package cards + preview; server-side money enforcement in submission & Midtrans payment; admin promo fields in /admin/packages + settings) + full web → src UX port (hour-granularity posted time, /guide page + home section + footer, conditional deadline fields, job share w/ clipboard fallback) | PENDING |
| 2026-09-09 | `3b98573` | `docs/DEPLOY_TRACKER.md` promotion ledger created + BUILD_TRACKER note; **same push promoted `9551529`, `91a2de3`, `e9c74c1`, `4b06245` to production** (`staging:main` ff `2bd8c22..3b98573`) — those four entries removed per the promotion rule | PENDING |

*(No application-code changes pending — documentation/tracker commits only.)*

---

## Promoted to production

*(empty — entries are deleted from the pending table above once pushed to `main`; nothing to keep here)*
