# BaliKerja Deploy Tracker — Staging → Production promotion ledger

**Rule (owner workflow, started 2026-09-09):**

1. **Every push to `staging` MUST add an entry** below (newest first): date, commit hash(es), what changed. `PENDING` status.
2. When the change is **pushed to production (`main`)**, **DELETE the entry** from this file (that's the "update" — gone from staging-pending means live in production).
3. Only commits on `staging` that are not yet on `main` are listed. Use `git log origin/main..staging --oneline` to verify.
4. Never push `staging` locally with `vercel --prod` — production deploys come from the `main` branch only (git-based).

---

---

## On staging — PENDING production promotion

- **2026-09-21 — Community Events hub** (`925829a`, follow-up `3cc92b3`) — new `/events` editorial hub + `/events/[slug]` article page, homepage "Acara & Job Fair" section (auto-hidden at 0 upcoming events), free-submission CTA (WhatsApp `+628996461000` / `admin@bali-kerja.com`), and `/admin/events` CRUD with poster upload (new "Events" sidebar item under Listings). Header/footer nav + sitemap updated. Follow-up `3cc92b3` (owner feedback after first use): duplicate submissions are now impossible (fieldset lock + submit-lock ref + create-only title/date duplicate guard), saving shows a persistent in-progress banner and a modal success popup, the new-event form resets to empty after saving, and the event description uses the same rich-text editor/rendering as job descriptions. ✅ Migration `web/supabase/migrations/023_events.sql` is **applied on both projects** (verified 2026-09-21 by read-only probe: staging `zkmlflyxgrvplvfqwvpp` = table + 1 test row, production `gahusuyqowyruuxinbcl` = table, 0 rows). Deploy surface: no env-var changes.

> ⚠️ **Note (2026-09-21):** `web/.env.local` currently points at the **production** Supabase project (`gahusuyqowyruuxinbcl`), not staging — check `NEXT_PUBLIC_SUPABASE_URL` before running anything that writes (per `docs/SUPABASE_ENVIRONMENTS.md`).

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
