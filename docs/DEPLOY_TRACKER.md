# BaliKerja Deploy Tracker — Staging → Production promotion ledger

**Rule (owner workflow, started 2026-09-09):**

1. **Every push to `staging` MUST add an entry** below (newest first): date, commit hash(es), what changed. `PENDING` status.
2. When the change is **pushed to production (`main`)**, **DELETE the entry** from this file (that's the "update" — gone from staging-pending means live in production).
3. Only commits on `staging` that are not yet on `main` are listed. Use `git log origin/main..staging --oneline` to verify.
4. Never push `staging` locally with `vercel --prod` — production deploys come from the `main` branch only (git-based).

---

## On staging — PENDING production promotion

- **2026-09-11** — commit `424d0dd` — **fix(ux): `/admin/jobs` action menu clipped inside list container.** The three-dot ⋮ menu was rendered `position:absolute` inside the row's `<td>`, so the table's `overflow-x-auto` wrapper clipped it ("popup inside the list"). Now rendered in a viewport-`fixed` overlay outside the Card/list (anchored to the trigger button's rect), with outside-click dismissal. Includes `docs/BUILD_TRACKER.md` entry. Validation: `tsc --noEmit` clean, eslint 0, `npm run build` passes.

---

## Promoted to production

*(empty — entries are deleted from the pending table above once pushed to `main`; nothing to keep here)*
