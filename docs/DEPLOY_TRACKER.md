# BaliKerja Deploy Tracker — Staging → Production promotion ledger

**Rule (owner workflow, started 2026-09-09):**

1. **Every push to `staging` MUST add an entry** below (newest first): date, commit hash(es), what changed. `PENDING` status.
2. When the change is **pushed to production (`main`)**, **DELETE the entry** from this file (that's the "update" — gone from staging-pending means live in production).
3. Only commits on `staging` that are not yet on `main` are listed. Use `git log origin/main..staging --oneline` to verify.
4. Never push `staging` locally with `vercel --prod` — production deploys come from the `main` branch only (git-based).

---

---

## On staging — PENDING production promotion

### 2026-09-17 — CV Maker phase 2 + free-checkout engine + print fix + SEO

**Branch `CV-Maker` merged into `staging`.**
Commits: `73e21b3` (Vercel production deploys disabled for `main`), `b608b0e` (CV Maker phase 1),
`c27b633` (free / 100% discount checkout that bypasses the payment gateway),
plus the phase-2 + print-fix + SEO commit.

What changed:

- **CV Maker (new product):** `/cv` landing, `/cv/[token]` private editor (no accounts — private
  token), `/cv/[token]/print`, `POST /api/cv`, `PATCH /api/cv/[token]`,
  `POST /api/cv/[token]/order`, `GET /api/cv/[token]/status`. 3 ATS-safe templates, bilingual
  generated document, autosave, live A4 preview.
- **Payments:** `payments` generalised with `purpose` (job_post | cv_export) + `cv_document_id`;
  `lib/payment/settle.ts` is now the single settlement routine shared by the webhook and the
  zero-total path.
- **Free / 100% discount checkout:** when the DB-resolved total is 0 the order is settled inside the
  app and Midtrans is never called. Applies to job posts **and** CVs.
- **Admin:** `/admin/packages` gains a CV Maker product card (price, promo, 100%/0 = free).
- **Print fix:** margins moved inside each sheet (`@page margin: 0`) so they are identical on every page regardless of the print-dialog margin setting, plus a client-side A4 page splitter (`CvPaginatedSheet`) — the preview now shows page 1, 2, 3… and exactly those pages are printed.
- **Photo (optional):** top-right of the header, 3×4 / 4×6 / custom mm, max 5 MB JPEG/PNG/WebP → new public storage bucket.
- **Incomplete-CV warning:** advisory dialog listing empty sections before paying or downloading.
- **SEO:** `/cv` in the sitemap (priority 0.8), keyword-targeted metadata, FAQPage + WebApplication JSON-LD.

⚠️ **Required before this works on staging:** run
`web/supabase/migrations/018_cv_maker.sql`, then `019_free_checkout.sql`, then
`020_cv_photos_bucket.sql` against the **staging** Supabase project (`zkmlflyxgrvplvfqwvpp`).
Without them `/cv` renders but creating a CV fails, the CV price stays hidden, and photo uploads
return PHOTO_UPLOAD_FAILED.

⚠️ **Do NOT promote to production until origin/main receives this** — production is Cloudflare
(`bali-kerja.com`) and must get the same migrations applied to the production Supabase project
(`gahusuyqowyruuxinbcl`) in the same order.

---

## Promoted to production

*(empty — entries are deleted from the pending table above once pushed to `main`; nothing to keep here)*
