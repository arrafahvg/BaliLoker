# BaliKerja CV Maker — Product Specification & Build Log

**Status:** Phase 1 built (editor + preview + private link), Phase 2 (paid download) pending
**Owner-approved model:** pay-per-CV, no login, no subscription
**Supersedes:** `docs/BALI_KERJA_BUILD_SPEC.md` §66 *only* for the CV-Maker product line
**Branch:** `CV-Maker` (branched from `staging`)

> This document is the single source of truth for the CV Maker. It carries its
> own status + validation log because the owner has waived `docs/BUILD_TRACKER.md`
> updates for this workstream.

---

## 1. Why this exists

`/api/apply` already lets employers accept on-site applications (`apply_web`) with
a CV upload into the private `cvs` bucket (migration `011`). That means a job
seeker must **already own a CV** to use the fastest application path. A CV Maker
removes that friction, creates a second revenue line, and opens an organic
search surface (`contoh CV`, `surat lamaran`) that feeds job listings.

## 2. Locked product decisions

| Decision | Value | Rationale |
|---|---|---|
| Identity | **Private token URL** (`cv_documents.private_token`) — *no accounts* | Mirrors `jobs.management_token` / `/manage/job/[token]`. Zero auth surface, no session bugs, minimal PII. Keeps §66 ("no job seeker accounts") intact. |
| Billing | **One-time purchase per CV** — no subscription | No recurring billing, dunning, tokenization, or cancellation flows to maintain. |
| Free tier | Full editor + live A4 preview + template switching + document language toggle | "Preview is free. The file is the product." Nothing downloadable for free, so there is no watermark to strip and no free-export pipeline to maintain. |
| Price | **Rp5.000 per CV**, single price point (DB-driven, no promo on launch) | Same anchor as the BASIC job package. |
| Export | **Browser print-to-PDF** (`window.print()` against A4 `@media print` CSS) | Zero dependencies, zero runtime cost, one template definition serves both preview and PDF. No headless Chrome, no paid render API. |
| Storage | **Store the JSON, never the PDF** | Keeps the whole feature inside free storage tiers; the PDF is regenerated on demand from the same data. |
| Templates | 3 ATS-safe single-column templates (Classic / Modern / Minimal) | "ATS-scannable" is a verifiable claim, not a template-count marketing number. |
| Language | Generated document can be **Indonesian or English** | Real Bali-market differentiator: villas/hotels want EN, local businesses want ID. |
| Tooling | **Free-only** — no paid services, no new infra | Everything runs on existing Cloudflare (prod) / Vercel (staging) / Supabase / Resend / Turnstile free tiers. |

## 3. Scope

### In scope (Phase 1 — built)
- `/cv` public landing: value proposition, live template gallery, price, FAQ, SEO copy.
- `/cv/[token]` editor: autosave, sections, template + accent + document-language switching, sticky A4 preview, private-link sharing.
- `/cv/[token]/print` A4 print/PDF render of the same template code path.
- `POST /api/cv` create draft; `PATCH /api/cv/[token]` save.
- Admin-readable `cv_documents` + `cv_products` tables; `payments` generalised for a second product.

### In scope (Phase 2 — next)
- Paid unlock of the export (Midtrans Snap), `payments.purpose = 'cv_export'` dispatch in the existing webhook, entitlement check on the print route.
- Channel restriction (`enabled_payments`: QRIS + e-wallets only) — **mandatory**, see §6.
- Bilingual transactional emails (private link, download ready), admin CV section, cron cleanup of expired drafts.

### Explicitly NOT in scope
Accounts · subscriptions · AI rewriting · cover letters · CV/DOCX **import** (parsing) · drag-and-drop canvas · photo upload · DOCX export · application tracker · 20+ templates. Each is a known bug farm with little marginal value at Rp5.000.

## 4. Release gates (hard rules)

1. **Do not promote Phase 1 to production alone.** The export route is intentionally ungated while payments do not exist. Production (`main` → Cloudflare) must not receive the CV Maker until Phase 2's entitlement check is live.
2. Production stays Cloudflare/`bali-kerja.com`. Vercel deployments for `main` are disabled (`web/vercel.json` → `git.deploymentEnabled.main = false`); Vercel remains the **staging/preview** host only.
3. All DB work targets the **staging** Supabase project unless the owner explicitly requests production (`docs/SUPABASE_ENVIRONMENTS.md`).
4. No fake payment success, no fake analytics (§67).

## 5. Data model

Migration `web/supabase/migrations/018_cv_maker.sql` (apply to **staging only** for now).

| Table | Purpose | Notes |
|---|---|---|
| `cv_products` | Price of the CV product (`CV_EXPORT`, Rp5.000) | Mirrors `job_packages` incl. `promo_price_idr` / `promo_percent`, so `resolvePackagePricing()` and the admin promo rules apply unchanged. RLS: admin read. No hard-coded price anywhere in code (§54). |
| `cv_documents` | One row per CV | `private_token` (unique, 24 random bytes hex) is the identity; `data` is the small resume JSON; `template_code` / `lang` / `accent_color` are denormalised for admin listings; `contact_email` is optional and only used to re-send the link; `expires_at` defaults to +90 days. RLS: admin read only. |
| `payments` (altered) | All money, both products | `+ purpose ('job_post' \| 'cv_export')`, `+ cv_document_id`, `submission_id` now nullable, CHECK `payments_exactly_one_target` (a paid row always traces back to exactly one purchase), index on `cv_document_id`. **No `cv_payments` fork** — one webhook, one refund path, one revenue dashboard. |

`updated_at` is written by application code (this schema defines no `updated_at` triggers anywhere — checked before writing the migration).

### The resume JSON (`CvData`)

`basics` (name, headline, email, phone, city, website, summary) · `experience[]` (role, company, location, start, end, current, bullets[]) · `education[]` · `skills[]` (name, level 0-5) · `languages[]` (name, level basic…native) · `certifications[]` · `sectionOrder[]` · `template` · `accent` · `lang`.

Engineering rules enforced in `web/lib/cv/resume.ts`:
- `parseCvData()` **never throws** — it coerces any payload into a valid `CvData`, so one bad field can never break a saved document or the editor.
- Hard limits per field (`CV_LIMITS`) plus a 24 KB serialised cap, enforced on every save.
- Periods are **free text** ("Feb 2023"), not parsed dates → no locale/timezone formatting bugs.
- All values render as text through React → no HTML surface, no sanitiser needed.
- `normalizeSectionOrder()` guarantees every section key appears exactly once, so a malformed order can never hide a section.

## 6. Money rules (Phase 2 — critical)

At Rp5.000 the fee structure decides whether the product is viable. Verified against Midtrans' published Indonesian fees:

| Channel | Fee | Net on Rp5.000 |
|---|---|---|
| QRIS | 0.7% | ≈ Rp4.965 |
| GoPay / ShopeePay | 2% | ≈ Rp4.900 |
| DANA / OVO | 1.5% | ≈ Rp4.925 |
| Credit card | 2.9% + Rp2.000 | ≈ Rp2.855 |
| **Bank transfer / VA** | **Rp4.000 flat** | **≈ Rp1.000** |
| **Alfamart / Alfamidi / DAN+DAN** | **Rp5.000 flat** | **≈ Rp0** |

`createPayment()` currently sends **no `enabled_payments`**, so every channel (including the flat-fee ones that erase the margin) is offered. Phase 2 must therefore:

1. add an optional `enabledPayments?: string[]` to `CreatePaymentInput` (`web/lib/payment/provider.ts`) and pass it through the Snap body in `midtrans.ts`;
2. restrict CV orders to **QRIS + e-wallets** (`other_qris`, `gopay`, `shopeepay`, `dana`, `ovo` — confirm the exact enum strings against the Snap "JSON Objects" reference while implementing);
3. **the same restriction should be applied to the existing Rp5.000 BASIC job-post payments**, which suffer identical erosion today;
4. confirm with Midtrans the actual rate for the "digital product" merchant category before freezing the price (their pricing page states different fees apply to gaming/digital-product businesses);
5. Channel restriction is no longer a *margin* requirement: the owner has confirmed that Midtrans' **customer-borne processing fee** can be enabled on the account, so the flat-fee channels (VA Rp4.000, Alfamart Rp5.000) no longer eat the merchant's margin. My earlier finding stands only in the narrow sense that Midtrans exposes **no API/dashboard *parameter*** for it in the docs I could read (Snap params, General Settings, Snap Preference, payment-method activation) — it is a merchant-level capability, not a request field. The `enabled_payments` work is therefore optional and kept as a lever for conversion/UX (a Rp5.000 CV must not make the buyer pay Rp10.000 through a flat-fee channel), not a necessity.

### Zero-total checkout — free product / 100% discount (owner requirement)

The application, not the gateway, decides when nothing has to be paid:

- Admin can make a product free in **two** equivalent ways: set `price_idr = 0`, or set a **100% promo** (`promo_percent = 100`, or `promo_price_idr = 0`). Migration `019_free_checkout.sql` relaxes the old `promo_percent < 100` check and discovers the auto-generated constraint name from `pg_constraint` rather than guessing it.
- `resolvePackagePricing()` now accepts `promo_percent = 100`, so every existing consumer (pricing page, post-job wizard, CV editor, admin summaries) shows the free price consistently.
- When the resolved total is **0**, `createProviderPayment()` / `createCvExportPayment()` call `settleZeroTotalPayment()` and **never touch Midtrans**: no Snap session, no redirect, no API call.
- The order is written to `payments` as `PENDING` and immediately settled through `markPaymentPaid()` — the *same* routine the Midtrans webhook uses — so job/CV state transitions, the management-link email, the audit trail and the revenue view behave identically to a real payment.
- Free orders are explicitly identifiable for reconciliation and refunds (§77–78): `provider = 'internal'`, `amount_idr = 0`, `is_free = true`, no `provider_ref`/`transaction_id`. `requestRefund()` refuses them before reaching the gateway.
- Idempotent: an existing `PENDING`/`PAID` payment for the same target is reused, so retrying a free checkout cannot create duplicate payments.
- Amounts are **always** resolved from the product row server-side, so a client can never force a zero total.

This applies to **both** products: job posts (`purpose = 'job_post'`) and CV exports (`purpose = 'cv_export'`).

## 7. Security, privacy, SEO

- **Token = credential.** `isValidCvToken()` validates the shape before any query; there is no list endpoint; `/cv/[token]*` is `force-dynamic`, `revalidate = 0` and `robots: { index: false }` (same posture as `/manage/job/[token]`).
- **Writes are throttled** per token (120 / 5 min) and per IP for creation (10 drafts / hour); bodies are capped at 30 KB before parsing.
- **Turnstile is deliberately absent from draft creation** (free, PII-free, rate-limited) to avoid the known "widget not solved → TURNSTILE_FAILED blocks the first interaction" failure mode. It belongs on the Phase 2 order endpoint, which is the money path.
- **PII:** the only data collected is what the seeker types into their own CV, plus an optional email used solely to re-send the private link. No accounts, no CV database, no candidate profiles (keeps §66 and §75 intact). Rows expire after 90 days; `deleteCvDocument()` exists for removal requests.
- **Storage:** no generated file is ever stored — the JSON is a few KB and the PDF is re-rendered on demand, so the feature stays inside the free storage tier.
- **SEO:** `/cv` is indexable, canonicalised, in the sitemap, and added to the `RESERVED_CMS_SLUGS` guard; every private token page is noindex.

## 8. Files

| Path | Role |
|---|---|
| `web/lib/cv/resume.ts` | `CvData` model, limits, `parseCvData()`, helpers. Single source of truth. |
| `web/lib/cv/labels.ts` | Bilingual labels **for the generated document** (kept out of the UI i18n system on purpose). |
| `web/lib/cv/templates.tsx` | Template registry + `CvSheet` + shared section renderers (inline styles, single column, ATS-safe). |
| `web/lib/cv/sample.ts` | Landing-page gallery samples (id + en). |
| `web/lib/cv/repository.ts` | `server-only` data access: create / get by token / save / delete / pricing / `recordCvExport()`. |
| `web/lib/cv/photo.ts` | CV photo upload: 5 MB cap, JPEG/PNG/WebP with magic-byte verification, storage cleanup on replace. |
| `web/components/cv/cv-paginated-sheet.tsx` | Client-side A4 page splitter — the source of truth for what the preview shows and what prints. |
| `web/components/cv/cv-photo-field.tsx` | Photo upload UI + 3×4 / 4×6 / custom (mm) size picker. |
| `web/components/cv/cv-incomplete-dialog.tsx` | Advisory "…has not been filled in. Continue?" dialog (+ `missingCvSections()`). |
| `web/lib/payment/settle.ts` | **The** single settlement routine (`markPaymentPaid`) — used by both the Midtrans webhook and the internal free checkout. |
| `web/components/cv/cv-checkout-card.tsx` | Purchase panel: price, optional email, Turnstile, free path, gateway redirect, post-payment polling, download button. |
| `web/components/cv/cv-landing-view.tsx` | `/cv` landing: hero, live gallery, price, FAQ, SEO block. |
| `web/components/cv/cv-editor-view.tsx` | Editor shell: autosave, tabs, preview, design tab, private link. |
| `web/components/cv/cv-form.tsx` | Per-section forms + list row editors (move/remove) + bullet editor. |
| `web/components/cv/cv-print-view.tsx` | Print view (auto-opens the print dialog, sets the PDF filename). |
| `web/app/cv/page.tsx` | Landing page (SEO metadata, DB price). |
| `web/app/cv/[token]/page.tsx` | Private editor page. |
| `web/app/cv/[token]/print/page.tsx` | Print/PDF surface. |
| `web/app/api/cv/route.ts` | `POST` create draft. |
| `web/app/api/cv/[token]/route.ts` | `PATCH` autosave. |
| `web/app/globals.css` | `.cv-sheet` A4 geometry + `@media print` rules (hides site chrome). |
| `web/components/layout/header.tsx`, `footer.tsx` | `CV Maker` navigation entry (desktop nav, mobile drawer, footer). |
| `web/lib/i18n/translations.ts` | ~90 new `cv_*` keys in **both** id and en. |
| `web/types/database.ts` | `CvProduct`, `CvDocument`, `CvDocumentStatus`, `PaymentPurpose`; `Payment` updated. |
| `web/vercel.json` | `git.deploymentEnabled.main = false` (Vercel production off; staging/preview only). |
| `web/supabase/migrations/018_cv_maker.sql` | Schema + seed. |
| `web/app/sitemap.ts` | `/cv` added; `cv` added to reserved CMS slugs. |

## 9. Status log

| # | Item | Status | Note |
|---|---|---|---|
| 1 | Vercel production deployment disabled | DONE | `web/vercel.json` → `git.deploymentEnabled: { main: false }`. Production is Cloudflare/`bali-kerja.com`; Vercel now only builds staging + feature-branch previews. Owner still to confirm the stale Vercel production domain is removed in the dashboard and to prune the old production deployment. |
| 2 | Spec + migration + Phase 1 code | DONE | Branch `CV-Maker` (from `staging`). |
| 3 | Editor + live A4 preview + 3 templates + autosave + private link + bilingual document | DONE | Free tier exactly as agreed: full editor and preview, **no downloadable file** until purchase. |
| 4 | Paid download (Midtrans) | DONE | `createCvExportPayment()` + `POST /api/cv/[token]/order` + entitlement gate on `/cv/[token]/print`. Unpaid visitors receive no file; the server redirects them back to the editor. After the gateway return the buyer's page polls `/api/cv/[token]/status` so a late webhook shows "waiting", never a false failure. |
| 5 | Free / 100%-discount checkout with gateway bypass | DONE | Applies to CV exports **and** job posts — see §6. `provider='internal'`, `amount_idr=0`, `is_free=true`; refunds refuse these before hitting the provider. |
| 6 | Admin CV pricing (including free) | DONE | `/admin/packages` → "CV Maker product" card, `upsertCvProductAction`, audit-logged as `CHANGE_PRICING`. Job packages can now also carry a 100% promo and are documented in the dialog. |
| 7 | Prominent CV-language switch + requested copy | DONE | The ID/EN switch sits next to the preview and changes the **generated document** (not the UI); CTA/nav copy is now "Bikin CV" (id) / "Make CV" (en). |
| 8 | Turnstile on the money path | DONE | Enforced on `POST /api/cv/[token]/order` (draft creation stays open on purpose). The token is reset right after it is read, so a retry never reuses a consumed token. |
| 9 | Bilingual purchase email | DONE | `cv_export_ready` template (id + en, auto-editable in `/admin/cms/email-templates`) + `sendCvExportReadyEmail()` — deduped per CV and fired from the shared settlement routine, so a **free** order delivers the private link too. |
| 10 | Cron purge of expired CV drafts | DONE | `purgeExpiredCvDrafts()` runs in `runMaintenance()`; only `DRAFT`/`SAVED` rows are deleted — a purchased CV is never removed. |
| 11 | Print/preview parity + multi-page (owner-reported) | FIXED | Margins now live **inside** each sheet (`@page { margin: 0 }` + sheet padding), so the printed result has identical margins around every page no matter which margin setting the browser's print dialog uses. A client-side page splitter (`CvPaginatedSheet`) measures every indivisible item off-screen and packs it into real A4 pages, so the preview shows page 1, 2, 3… and printing produces exactly those pages — the preview and the PDF now come from the same flow items. |
| 12 | SEO for "Bikin CV Gratis" / "Buat CV Gratis" | DONE | Language-aware `generateMetadata` (title + description + keywords), H1 is now "Bikin CV Gratis", and FAQPage + WebApplication JSON-LD is generated from the **same i18n dictionary the page renders** (so indexed text can never drift). `/cv` sits in the sitemap at priority 0.8. |
| 13 | Optional profile photo | DONE | Top-right of the header; sizes 3×4, 4×6 or custom (mm, clamped 15–60 / 15–80). Max 5 MB JPEG/PNG/WebP via `POST /api/cv/[token]/photo` into the new public `cv_photos` bucket (migration 020), magic-byte verified and throttled per token; the replaced file is deleted and `parseCvData` rejects any URL that is not our own storage object. |
| 14 | Incomplete-CV warning before download | DONE | Advisory dialog listing the empty sections (ringkasan/pengalaman/pendidikan/keahlian) before paying or printing. It never blocks — an incomplete CV is sometimes exactly what the seeker wants — and it is portalled to `<body>` so the preview's `zoom` cannot shrink it. |
| 15 | Blank second page on a one-page CV (owner-reported) | FIXED | Two causes, both fixed: (a) the print route's own wrapper spacing (`pt-6` on the container, `pb-16` on the document wrapper) and the app shell's `min-h-screen` each added height beyond the A4 page, and (b) a sheet of exactly `297mm` can round past the browser's A4 page box (1122.52px). Every print-route wrapper is now zeroed, `min-h-screen` is neutralised in print, the sheet is `296mm`, and the off-screen measuring copy is force-hidden (`.cv-measure`). A one-page CV prints one page; a multi-page CV still prints exactly N. |
| 16 | CV revenue visibility in `/admin/payments` | PENDING | Add a `purpose` / `is_free` filter so free and CV orders are separable from job-post revenue. |
| 17 | Employer-bundled CV credits; `/cv/contoh-*` SEO pages; "apply with this CV" into `apply_web` | PENDING (Phase 3) | The largest strategic upside; deliberately not started yet. |
| 18 | Long content overflow in preview (owner-reported) | FIXED | The preview pinned every page to a fixed `height: 297mm`, so content that did not fit spilled past the page rectangle. Pages now use `min-height` (the box grows to contain the text instead of text spilling out); long experience entries are split at bullet boundaries so the page splitter can distribute them across pages; and the preview now shows the page count plus a bilingual note that long CVs are split across several A4 pages (`cv_pages` / `cv_multi_page_hint`). |

| 19 | Paid CV bounced back on re-download (owner-reported) | FIXED | Root cause: every autosave PATCH rewrote `status` unconditionally to DRAFT/SAVED, so the first autosave after a successful payment downgraded `PURCHASED → SAVED` and the print gate rejected the paying user. Fixes: (a) `saveCvDocument()` never downgrades a `PURCHASED` document; (b) both `/cv/[token]` and `/cv/[token]/print` self-heal — if the status was ever downgraded but a settled (`PAID`, including free/internal) payment exists for the CV, the status is repaired back to `PURCHASED` on visit, so already-affected CVs recover without any manual DB fix. A paying customer can now edit and re-download with the same token indefinitely. |
| 20 | Page separator in the A4 preview (owner-reported) | DONE | `CvPaginatedSheet` now renders a dashed "Halaman N" divider (`cv_page_divider`, id+en) before every page after the first, so a multi-page CV no longer looks like one continuous sheet. It carries `.no-print`, so the PDF is unchanged (still exactly one sheet per page via `break-after`), and it is sized in `mm` so it scales with the preview `zoom` (larger base size under 640 px, where the preview zooms to 0.34). Preview spacing between pages is now owned by `.cv-page-divider`, because the pages are no longer adjacent siblings. |
| 21 | Unfinished payment had no way back (owner-reported) | FIXED | Root cause: `createProviderPayment()` / `createCvExportPayment()` returned `redirectUrl: null` whenever a `PENDING` row already had a Snap token, so closing Snap mid-payment was a dead end — `/manage/job/[token]` showed no action at all and the CV editor surfaced "could not start payment". Fixes: (a) `getPendingPayment()` + `resumeUrlFor()` expose the unfinished order and rebuild its hosted page from `payments.provider_ref` (`{host}/snap/v4/redirection/{token}` is deterministic, so **no new column and no migration**); (b) both order endpoints accept `mode: "restart"` → `abandonPendingPayment()`, which asks the gateway FIRST (an order that settled meanwhile is settled locally through `markPaymentPaid()`, so switching can never double-charge), best-effort cancels, marks the row `CANCELLED` and creates a NEW order id — the only honest way to change method, because Snap pins the method once one is chosen; (c) UI: `/manage/job/[token]` renders `PaymentPanel` for ANY `PENDING_PAYMENT` job (even when the previous order already expired) and `CvCheckoutCard` offers "Lanjutkan pembayaran" + "Ganti metode pembayaran". |

## 10. Validation log (Phase 1)

| Check | Result |
|---|---|
| `npx tsc --noEmit` (in `web/`) | **PASS** — 0 errors |
| `npm run lint` (in `web/`) | **PASS** — 0 errors; the 14 remaining warnings are all pre-existing files, none in `cv/*` |
| `npm run build` (in `web/`) | **PASS** — route table includes `/cv`, `/cv/[token]` (11.5 kB), `/cv/[token]/print`, `/api/cv`, `/api/cv/[token]`, `/api/cv/[token]/order`, `/api/cv/[token]/status`, `/admin/packages` (8.16 kB) |
| Payment-flow regression | **PRESERVED** — the webhook now delegates to the shared `markPaymentPaid()`, so the job PAID → PENDING_REVIEW transition and the management-link email keep exactly one trigger; a non-PAID event still only updates the payment row. |
| Migrations executed | **NOT YET** — `018_cv_maker.sql` and `019_free_checkout.sql` must be run against **staging** (`docs/SUPABASE_ENVIRONMENTS.md`) by hand, in that order. |
| End-to-end manual test | **PENDING** — needs both migrations on staging and the branch deployed to a Vercel preview: create a CV → edit every section → confirm autosave → reorder/accent/language → buy (sandbox Midtrans) → return and confirm the poll flips to paid → print to PDF. Also test a free product by setting the CV price to 0 in `/admin/packages` and confirming **no Midtrans request is made**. |
| Print pagination (1 page and 2+ pages) | **PENDING owner re-test** — the fix is structural (wrapper spacing zeroed, sheet pinned to 296mm, measuring copy hidden, one sheet per page with `break-after: page`); the browser print preview is the real test. |
| Payment resume + change method | **PARTIAL (build-only)** | `npx tsc --noEmit` clean, eslint clean, `npm run build` succeeds. The restart path asks the gateway for the real state first (settled → settled locally, never a second charge) and `mode` is backward compatible (default `"pay"`, so the post-job wizard is unaffected). Sandbox E2E — close Snap → resume → switch method on BOTH products — still to be run. |

## 11. Open items before this reaches production

1. Run `018_cv_maker.sql`, `019_free_checkout.sql` **and** `020_cv_photos_bucket.sql` on **staging** (in that order — 020 creates the `cv_photos` storage bucket the photo upload needs), then walk the end-to-end list above.
2. Verify the free path deliberately: set the CV price to 0 (or a 100% promo) in `/admin/packages`, buy the CV, and confirm the payment row is `provider='internal'`, `amount_idr=0`, `is_free=true`, `status='PAID'` with **no** Snap session and no `provider_ref`.
3. Re-test a normal job-post payment to prove the webhook refactor did not regress: paid → job becomes PENDING_REVIEW and the management-link email still arrives once.
4. Confirm the Midtrans sandbox/production keys and the fee-split setting on the live merchant account.
5. Optional lever: restrict `enabled_payments` to QRIS + e-wallets so a flat-fee channel can never make the buyer pay more than the CV costs.
6. Add the `purpose`/`is_free` breakdown on `/admin/payments` so CV and free orders are separable from job-post revenue.
7. Optional: after Google Search Console has crawled `/cv`, check the FAQ rich-result coverage for "bikin cv gratis" / "buat cv gratis" and iterate on the H1/copy if it does not surface.
8. Sandbox-test the unfinished-payment paths on both products: start a payment, close the Snap tab, then reopen the management link / CV editor and confirm (a) "Lanjutkan Pembayaran" reopens the SAME order, (b) "Ganti Metode Pembayaran" cancels it and opens a fresh Snap page with the method chooser, and (c) the old order is `CANCELLED` in `/admin/payments` with no possibility of a second charge.
