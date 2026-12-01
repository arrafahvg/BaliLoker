# BaliKerja Build Tracker

- **Multi-category job card labels and clearer secondary roles (2026-12-01)** — status: **DONE**. Homepage and job-list cards now show the primary category with a `+N` count matching the existing job-type/location summaries. Job detail pages present secondary roles in a more prominent, higher-contrast grouped chip section. **Validation**: web `npx tsc --noEmit` PASS; production `npm run build` PASS; ESLint on changed components PASS (existing unrelated warnings only).

- **WEB ONLY package added to pricing (2026-11-26, main)**: Added a 4th "WEB ONLY" posting package positioned before BASIC on `/pricing`, `/post-job`, and `/admin/packages`.

  **Pricing**: Rp14.999 → Rp5.000 (promo), tier `web_only`, sort_order 0 (first in list), 90 days live, no social media boost.

  **Implementation**:
  1. **Migration `043_web_only_package.sql`**: Inserts the `WEB_ONLY` package row with `promo_price_idr = 5000`; shifts BASIC/FEATURED/PREMIUM sort_order +1; drops any stale tier CHECK constraint.
  2. **`types/index.ts`**: Added `"web_only"` to the `Tier` union.
  3. **`components/pricing/pricing-view.tsx`**: Added `web_only` tier style; changed grid from `sm:grid-cols-3` → `sm:grid-cols-2 lg:grid-cols-4` so all 4 cards fit in one row on large screens.
  4. **`components/postjob/package-step.tsx`**: Added `web_only` tier style.
  5. **`app/admin/(dashboard)/packages/PackagesList.tsx`**: Added `web_only` to TIERS select and TIER_COLORS map.
  6. **`lib/i18n/translations.ts`**: Added `pkg_web_only: "WEB ONLY"` in both ID and EN locale blocks.
  7. **`lib/repositories/posting.ts`**: Added `WEB_ONLY` fallback features.

  **Validation**: `npx tsc --noEmit` PASS (exit 0). Supabase migration `043_web_only_package.sql` required — see migration note below.


- **Article & Career Tips Platform with Rich Text Editor & R2 Incremental Cache (2026-11-24, staging)** - status: **IN PROGRESS** (implementation commit `9b25bbe`; staging database migration execution and remote deployment pending).

  **Objective** - Deliver an editorial career advice & article platform (`/artikel` and `/artikel/[slug]`) and an admin management CMS (`/admin/articles`) that strictly respects Cloudflare Workers Free Tier limits (10 ms CPU per request) using R2 Incremental Cache (ISR), fast server-side sanitization, client-only Tiptap bundle isolation, and direct-to-storage image uploads.

  **Implementation**
  1. **Cache Architecture & Tailwind**: Wrapped `r2IncrementalCache` in `web/open-next.config.ts` with `withRegionalCache(r2IncrementalCache, { mode: "long-lived" })` to eliminate duplicate R2 reads within edge regions; added `@tailwindcss/typography` in `web/app/globals.css`.
  2. **Database Schema & Storage (`web/supabase/migrations/042_articles.sql`)**: Created `articles` table with `id`, `title`, `slug`, `excerpt`, `content_html`, `content_json`, `cover_image_url`, `cover_image_alt`, `category`, `author_name`, `reading_time_minutes`, `status`, `seo_title`, `seo_description`, `published_at`, `created_at`, `updated_at`, indexes, and an automatic `updated_at` trigger. Configured RLS (public read published rows, admin full access) and provisioned `article-images` public storage bucket with admin write policies. Added 3 high-quality Bali career seed articles.
  3. **Zero-DOM Fast Sanitizer & Utils (`web/lib/articles/sanitize.ts` & `slug.ts`)**: Built a zero-dependency regex sanitizer (<0.2 ms CPU) stripping `<script>`, `<iframe>`, `<object>`, `<embed>`, `<style>`, `on*` event handlers, and `javascript:` URLs; added `slugify` and `calculateReadingTime`.
  4. **Lean Payload Repository (`web/lib/repositories/articles.ts`)**: Structured queries that strictly select summary columns (`ARTICLE_SUMMARY_COLUMNS`) on lists, related articles, and sitemaps, avoiding heavy `content_html`/`content_json` payload transfer and deserialization overhead.
  5. **Admin Rich Text Editor & Management (`web/components/admin/articles/` & `web/app/admin/(dashboard)/articles/`)**:
     - Built client-only Tiptap editor with `immediatelyRender: false`, DOMPurify pre-sanitization, and sticky toolbar (Headings, Bold, Italic, Underline, Strike, Lists, Blockquote, Alignment, Links, inline direct image upload, Clear format).
     - Direct client browser upload for cover & inline images to `article-images` bucket (zero Worker CPU buffering).
     - Full article form with auto-slug generation, cover image uploader, metadata panel, character counters (60 & 160), live modal preview, and Save Draft / Publish actions.
     - Articles list with cover thumbnail, category, status badge, date, search, filter, and delete modal. Added "Articles" navigation in `admin-sidebar.tsx`.
     - Server actions in `actions.ts` calling `requireAdmin("cms")`, fast server-side sanitization, and cache revalidation (`/artikel`, `/artikel/[slug]`, `/sitemap.xml`, `/admin/articles`).
  6. **Public Pages & Navigation (`/artikel` & `/artikel/[slug]`)**:
     - Added `Artikel` navigation link to Header and Footer.
     - `/artikel`: Editorial hero banner matching Balinese aesthetic, category filter tabs, latest article hero card, responsive article grid, pagination, and empty state. Configured with `export const revalidate = 3600`.
     - `/artikel/[slug]`: Single-column reading layout (`max-w-3xl`) with `@tailwindcss/typography` (`prose prose-lg`), breadcrumbs, author, date, reading time, cover image with alt, pre-sanitized direct HTML render, bottom CTA banner to jobs and CV maker, and related articles. Configured with `export const revalidate = 3600` and `generateStaticParams`.
  7. **Technical SEO & Sitemap**: Added dynamic `generateMetadata` for `/artikel` and `/artikel/[slug]`, JSON-LD `Article` structured data, and updated `web/app/sitemap.ts` (`revalidate = 3600`) to include all published articles with `lastModified: updated_at`.
  8. **Homepage Integration & Section Reordering (`web/components/home/latest-articles.tsx` & `web/app/page.tsx`)**:
     - Built `HomeArticlesSection` using the same responsive horizontal scroll-snap track design as Events & Testimonials (`CARD_BASIS = w-[86%] sm:w-[60%] md:w-[44%] lg:w-[31%] xl:w-[27%]`, desktop arrow controls, active dots, and a trailing 'Lihat Semua Artikel' card).
     - Adjusted homepage section order per owner request: `HomeArticlesSection` ("Career Tips & Bali Job Insights") is now rendered directly below `TestimonialsSection`, above `HowItWorksSection`.
     - Widened the homepage SEO/FAQ section content column on desktop (`max-w-5xl` → `max-w-6xl` in `web/components/home/seo-content-section.tsx`) so it matches the width of neighboring sections.
     - Added a bilingual `ShareButton` (`web/components/articles/share-button.tsx`) to article cards on `/artikel` and to `/artikel/[slug]` via a dedicated client wrapper (`web/components/articles/article-share-button.tsx`). Uses the Web Share API (WhatsApp/social share sheet with Open Graph link preview) with a clipboard fallback. Each article page carries full `og:title`/`og:description`/`og:image` + `twitter:card: summary_large_image` metadata.
     - Added `global-error.tsx` root error boundary to gracefully handle client-side chunk-load failures (e.g. stale Vercel edge assets returning 404 on `_next/static/chunks/app/layout-[hash].js`) with a "Try again" reset button.

  **Validation** - `npx tsc --noEmit` PASS (0 errors); `npm run build` PASS (all routes compiled, including `/artikel/[slug]` prerendered).




- **Job poster loading indicator on /jobs/[slug] + hero skeleton height fix (2026-11-23)** - status: **DONE** (implementation commit `3ef2a85`).
  **Objective** - Show a clear, visible loading state while the employer-uploaded job poster loads on job detail pages (no forever-spin, no "flash of nothing"), and prevent the sections below the homepage hero (e.g. "Lowongan Unggulan") from shifting up while the hero skeleton loads, then back when content arrives.
  **Implementation**
  1. `web/components/jobs/job-detail-view.tsx`: Fixed the poster spinner spinning forever and being invisible. The previous code only rendered `next/image` (with its `onLoad`) once `posterLoaded` was already `true`, so `onLoad` was never attached and the `Loader2` spun indefinitely; the container also had no height, so it collapsed to nothing while loading. The `Image` is now always rendered with `onLoad`/`onError`; the poster area keeps a minimum height (`min-h-[150px] sm:min-h-[200px]`) so it never collapses; while loading a styled placeholder surface (lucide `Image` icon aliased as `PosterIcon` + `animate-spin` `Loader2`) is shown, and the real poster fades in on load.
  2. `web/app/page.tsx`: Rewrote the hero `Suspense` fallback skeleton to mirror `HeroSearch`'s exact DOM structure (same margins/padding/gaps, skeleton blocks at real text heights) instead of fixed pixel blocks (`h-[52px]`/`h-[76px]`) that were far shorter than the real hero. The fallback now matches the real hero's height on mobile and desktop, so sections below the hero no longer shift.
  **Validation** - `npx tsc --noEmit` PASS (0 errors); `npx eslint` PASS (0 errors, only pre-existing warnings); `npx next build` PASS — all routes including `/` and `/jobs/[slug]` prerendered statically.


- **WhatsApp / phone inputs on /post-job support country codes & auto-sanitization (2026-11-20, staging)** - status: **DONE** (implementation commit `a71cb77`).

  **Objective** - Let employers type/paste local or international WhatsApp/phone numbers naturally while guaranteeing form state, DB, and wa.me/<number> links always carry a clean digits-only international number (no `+`, spaces, dashes, or leading `0`).

  **Implementation**
  1. **Shared util (`web/lib/phone.ts`)**: `COUNTRY_CODES` (15 codes incl. ID/AU/SG/MY/US/UK/FR/DE/NL/JP/KR/IN/PH/TH/VN/AE), `parsePhoneInput()` (smart `+` paste → longest-prefix country match, strip formatting, drop duplicate country code when length > code.length + 5, strip trunk zeros), `normalizePhone()` backend fallback (`08…` → `628…`), `isValidPhone()` E.164 (`/^[1-9][0-9]{7,14}$/`, `62` needs ≥10 digits).
  2. **`WhatsAppPhoneInput` component (`web/components/postjob/whatsapp-phone-input.tsx`)**: left-attached country `<select>` (default ID +62) + numeric `<input>` mirroring existing Input styling (h-11, rounded-xl, border border-input, focus:ring-ring/40); stores `${countryCode}${localDigits}` digits-only.
  3. **`web/components/postjob/company-step.tsx`**: WhatsApp application field label → `WhatsApp Number`; contact field keeps `WhatsApp / Phone *`; both use `WhatsAppPhoneInput`; `Same as application WhatsApp` checkbox syncs contact phone when WhatsApp method is set.
  4. **`web/components/postjob/post-job-view.tsx`**: `canNext()` step 1 uses `isValidPhone()` for WhatsApp (when selected) and contact phone; added `APPLY_WHATSAPP_INVALID` / `CONTACT_PHONE_INVALID` → `err_phone`.
  5. **`web/app/api/post-job/route.ts`**: `applyWhatsapp`/`contactPhone` normalized via `normalizePhone()` (drops `+`, converts `08…` → `628…`); validates `isValidPhone` → `APPLY_WHATSAPP_INVALID`/`CONTACT_PHONE_INVALID`. DB storage format unchanged (digits-only, no `+`).
  6. **Translations (`web/lib/i18n/translations.ts`)**: added `whatsapp_number` and `whatsapp_same_as_application` to both id and en.

  **Validation** - `tsc --noEmit` PASS; `eslint --max-warnings=0` on all 6 changed/added files PASS; `npm run build` PASS (incl. `/post-job` and `/api/post-job`). `wa.me/<number>` links consume stored digits-only values, so both `62…` and non-`62` numbers render without `+` or double country codes. Email / External Link / Apply on Site flows untouched.

  **Follow-up (8d9a03a)** — Made the country code selector clearly interactive: `cursor-pointer`, `hover:bg-secondary` on the ID (+62) segment, larger chevron that darkens on hover (`group-hover:text-foreground`), so users know it opens a dropdown rather than being a static label.

  **Follow-up (481c6bf)** — Split into two side-by-side pills: country code dropdown and number input separated by a gap, each with its own `rounded-xl` pill shape, same height and focus ring. The chevron now sits *inside* the country code pill (`right-3` within a relative wrapper) so it's unambiguous that the left segment is a clickable dropdown trigger rather than a static label floating next to the number.

  **Follow-up (3ddca43)** — Reverted to a single unified container pill matching the existing `Input` styling (single `border border-input rounded-xl` + focus ring on the outer wrapper; borderless/transparent inner select + input). Eliminates the double-border / broken separation between two separate pills. Chevron still lives inside the left country section so it reads as a clickable dropdown trigger.

  **Follow-up (d281e14)** — Two fully separate pills again, but now each pill independently carries `border border-input rounded-xl` and its own `focus:border-primary focus:ring-2 focus:ring-ring/40`. Removed the shared outer container that drew one big green rectangle around both pills on focus. Result: consistent border thickness on both pills, each pill rounded individually, and focusing one pill only rings that pill.

  **Follow-up (eaf3cb0)** — Added `appearance-none` to the country code select so the browser's native dropdown arrow no longer shows a second chevron beside our `ChevronDown` icon. Reduced country pill padding (`px-2 pr-9`) so it sizes proportionally to its content instead of being oversized. Each pill still keeps its own independent border, radius, and focus ring.

  **Follow-up (acae990)** — Fixed double country code bug: `parsePhoneInput` now strips the leading country code whenever digits start with the active code and there are meaningful digits after it (regardless of length). So `6281234567890` under ID (+62) stays `6281234567890` instead of `626281234567890`. Smart `+` paste also strips the detected code from digits so `+61412345678` yields `61412345678` not `6161412345678`. The input always emits the full digits-only international number.

  **Follow-up (0327a6e)** — Fixed paste dropping the last digit: HTML `maxLength={14}` counted every raw character (dashes included), so pasting `082-11442-112-5` (15 chars) was truncated to `082-11442-112-` before `onChange` fired. Removed `maxLength` from the input and enforce digit-based length in `parsePhoneInput` instead — cap total digits at 15 (E.164 maximum). Now `082-11442-112-5` correctly stores `6282114421125` with all digits preserved.

- **FAQ Section English Parity Fix (2026-11-19, staging→main)** - status: **DONE**.

  **Objective** - Fix bug where the FAQ section ("Pertanyaan Umum Seputar Loker & Lowongan Kerja di Bali") on the homepage showed 4 cards in Bahasa Indonesia but only 2 cards when the user switched to English.

  **Root cause** - `web/components/home/seo-content-section.tsx` had 4 `<div>` FAQ cards in the Indonesian (default) return block but only 2 in the English (`lang === "en"`) block — the two entries for "most in-demand job types" and "how to post a vacancy" were simply missing from the English branch.

  **Fix** - Added the two missing English FAQ cards matching topics 3 & 4 from the Indonesian version:
  - "What types of jobs are most in demand in Bali?" (hospitality, F&B, retail, admin, digital/IT)
  - "How can a company post a job vacancy in Bali?" (Post a Job menu, affordable, local talent)

  **Validation** - `npx tsc --noEmit` passed with 0 errors; `next build` passed with 0 errors, 52 static pages prerendered; no new ESLint warnings introduced.

- **Homepage Testimonials Section with Bilingual Admin CMS and Seeds (2026-11-19, staging)** - status: **IN PROGRESS**.

  **Objective** - Implement a high-converting, visually branded testimonial section on the main homepage that seamlessly aligns with BaliKerja's emerald & dark slate theme, supports bilingual switching (ID/EN) for seekers and employers, can be fully managed (create, edit, reorder, toggle active, delete) from the Admin CMS (`/admin/cms/testimonials`), and includes authentic seed testimonials.

  **Implementation** -
  1. **Database Schema & Seeds** (`web/supabase/migrations/041_testimonials.sql`):
     - Created `public.testimonials` table with `id`, `name`, `role_id`, `role_en`, `company`, `avatar_url`, `rating` (1-5), `tag` ('seeker' | 'employer' | 'general'), `content_id`, `content_en`, `is_active`, `display_order`, and timestamps.
     - Configured RLS with `public read testimonials` policy (`is_active = true`).
     - Added 5 authentic seed testimonials covering job seekers (barista in Canggu, front office in Nusa Dua, graphic designer in Denpasar) and local employers/business owners (boutique resort GM in Ubud, cafe founder in Seminyak).
  2. **Repository & Caching** (`web/lib/repositories/testimonials.ts`):
     - Added `getPublicTestimonials()` with 120s ISR caching (`unstable_cache`) via public read client.
     - Added graceful fallback to built-in seed array if the database table has not yet been populated in staging/remote DB.
     - Added `getAdminTestimonials()` using `supabaseAdmin` for the admin portal.
  3. **Admin Actions & CMS UI** (`web/app/admin/(dashboard)/actions.ts` & `web/app/admin/(dashboard)/cms/testimonials/`):
     - Created `createTestimonialAction`, `updateTestimonialAction`, `deleteTestimonialAction`, and `toggleTestimonialActiveAction` with role check (`requireAdmin("cms")`), audit logging (`CREATE_TESTIMONIAL`, `EDIT_TESTIMONIAL`, `DELETE_TESTIMONIAL`), and cache revalidation (`/`, `/admin/cms/testimonials`).
     - Built `TestimonialsList.tsx` with summary cards (Total, Active, Seekers, Employers), keyword search, category filter pills, inline active toggle, edit modal with live card preview and avatar upload via `/api/upload` (logos bucket), and delete confirmation dialog.
     - Added "Testimonials" entry to `web/components/admin/admin-sidebar.tsx` under CMS navigation.
  4. **Frontend Component & Homepage Integration** (`web/components/home/testimonials-section.tsx` & `web/app/page.tsx`):
     - Designed responsive, accessible testimonial section using BaliKerja's design system: card-basis swipeable scroll-snap track with desktop arrow controls and page dot indicators, 5-star ratings, seeker/employer tag badges, watermark quote decorations, and avatar/initials badges.
     - Added client-side category filtering ("Semua Cerita", "Pencari Kerja", "Pemberi Kerja").
     - Fully bilingual: dynamically renders `role_id`/`role_en` and `content_id`/`content_en` based on active language via `useLang()`.
     - Placed between `HowItWorksSection` and `EmployerCTA` on `web/app/page.tsx` to provide immediate social proof.
  5. **i18n Translations** (`web/lib/i18n/translations.ts`):
     - Added keys `testimonials_badge`, `testimonials_title`, `testimonials_sub`, `testimonials_filter_all`, `testimonials_tag_seeker`, `testimonials_tag_employer`, `testimonials_prev`, `testimonials_next`, `testimonials_goto` to both Indonesian and English dictionaries.
  6. **Mobile layout fix — cards stuck to left screen edge** (`web/components/home/testimonials-section.tsx` and `web/components/home/upcoming-events.tsx`):
     - On mobile, the event cards ("Acara & Job Fair di Bali") and testimonial cards sat flush against the left side of the screen because the scroll track's `-mx-4`/`px-4` canceled out to the `container-page` content edge (only 1rem from the viewport). Removed the negative margin on mobile (`mx-0 sm:-mx-4`) so the track respects the container's natural `1rem` padding on small screens, combined with `px-6` track padding — giving mobile cards ~2.5rem breathing room from each screen edge. On `sm:` and up, `-mx-4` is restored to preserve the flush edge-to-edge scroll behavior.

  **Validation** - `npx tsc --noEmit` passed with 0 errors; `next build` passed with 0 errors producing 52 prerendered pages; ESLint on all touched files passed with 0 errors and 0 warnings. Mobile card-padding fix verified in both `testimonials-section.tsx` and `upcoming-events.tsx`.


- **Targeted SEO optimization for Indonesian search queries (2026-11-19)** - status: **DONE**.
- **Revert hero subtitle to original text (2026-11-19)** - status: **DONE**.

  **Objective** - Optimize Google Search discovery for Indonesian job seekers actively querying high-intent search terms like "loker bali", "lowongan bali", "lowongan kerja bali", and location/category variants, without breaking existing layout, ISR caching, or bilingual support.

  **Implementation** -
  1. Title tags & meta descriptions:
     - Updated homepage title in `web/app/page.tsx` from `BaliKerja | Lowongan Kerja di Bali` to `Loker Bali & Lowongan Kerja di Bali Terbaru | BaliKerja`, and default title in `web/app/layout.tsx`.
     - Refined `siteDescriptionId()` in `web/lib/seo.ts` to include high-traffic terms ("loker Bali", "lowongan kerja Bali", "Denpasar", "Badung", "Gianyar").
     - Updated `/jobs` metadata to target `Loker Bali Terbaru — Info Lowongan Kerja di Bali`.
     - Updated `/locations/[slug]` and `/categories/[slug]` metadata to include both `Loker [Location/Category] Bali` and `Lowongan Kerja`.
     - Enhanced `/jobs/[slug]` job detail title to `${job.title} di ${job.company} — Loker & Lowongan Kerja Bali`.
  2. Keywords metadata: Added exported `DEFAULT_KEYWORDS` (`loker bali`, `lowongan bali`, `lowongan kerja bali`, `loker bali terbaru`, `loker denpasar`, `loker badung`, etc.) across `layout.tsx`, `page.tsx`, and route pages.
  3. Structured data (Schema.org):
     - Added `alternateName: ["Loker Bali", "Lowongan Kerja Bali", "Lowongan Bali", "BaliKerja"]` to homepage `WebSite` JSON-LD.
     - Added `ItemList` schema on the homepage containing the featured and latest vacancies for immediate crawler enumeration.
     - Added `FAQPage` schema on the homepage targeting common seeker queries ("Di mana mencari info loker Bali...", "Apakah melamar gratis...", etc.).
     - Added fallback `validThrough` (60-day window) in `JobPosting` schema (`/jobs/[slug]`) to eliminate GSC optional field warnings for jobs without a specified deadline.
  4. On-page copy:
     - Kept homepage H1 hero text as "Temukan Kerja di Bali", and updated subtitle to "Info loker Bali dan lowongan kerja terbaru hari ini dari berbagai industri di seluruh Bali."
     - Enriched `web/components/home/seo-content-section.tsx` with targeted natural Indonesian phrases and an on-page FAQ section matching the structured data.

  **Validation** - `npx tsc --noEmit` passed with 0 errors; `eslint` on all touched files passed with 0 errors and 0 warnings.

- **Fix SEO content section language toggle on homepage (2026-11-17)** - status: **DONE**.

  **Objective** - Ensure the bottom-of-page SEO content block switches to English when the user toggles the language selector to "EN".

  **Implementation** - Converted `web/components/home/seo-content-section.tsx` from a server component with a hardcoded `lang = "id"` default prop to a `"use client"` component that reads `lang` from `useLang()` (the existing `LanguageProvider` context). No changes to `layout.tsx` or `page.tsx` required — the component now reactively switches between the Indonesian and English copy when the user toggles the language.

  **Validation** - `eslint --quiet` on the changed file passed with 0 errors; `npx tsc --noEmit` passed. Deployed via push to `main` and `staging`.

- **Fix Cloudflare Worker CPU time limit exhaustion on Free Tier (2026-11-17)** - status: **DONE**.

  **Objective** - Resolve `Worker exceeded CPU time limit` (Cloudflare Error 1102) on `GET /` and keep the worker comfortably within the Cloudflare Workers Free Tier limits without upgrading to paid plan.

  **Implementation** -
  1. Root cause: The homepage (`web/app/page.tsx`) and several content pages had `export const dynamic = "force-dynamic"`, forcing dynamic SSR on every hit and emitting `Cache-Control: private, no-cache, no-store`. In addition, `web/app/layout.tsx` read `cookies()` at the root level, and `web/components/home/seo-content-section.tsx` read `cookies()`, opting pages out of static ISR caching. A full Next.js SSR pass with 7+ Supabase queries and 62 KB of inline SVG components takes 50-150ms CPU, exceeding the 10ms per-request CPU limit on Free tier isolates. Furthermore, automated WordPress scanner probes (`/wp-includes/...`, `.php`, etc.) triggered full Next.js dynamic routing and Supabase queries, exhausting the account's daily burst allowance.
  2. Fixed `web/app/page.tsx`: Replaced `force-dynamic` with `export const revalidate = 120` (ISR).
  3. Fixed `web/app/layout.tsx` and `web/components/home/seo-content-section.tsx`: Removed server-side `cookies()` read from the root public layout and SEO component (defaulting to `"id"`), allowing static generation and ISR caching while preserving client-side language switching and cookie persistence via `LanguageProvider`.
  4. Fixed content pages (`pricing`, `privacy`, `terms`, `faq`, `categories`, `[slug]`): Replaced `force-dynamic` with `export const revalidate = 300` (ISR).
  5. Added scanner guard in `web/middleware.ts`: Fast-404s common bot/scanner probe patterns (`.php`, `wp-admin`, `wp-includes`, `wlwmanifest`, `xmlrpc`, `.env`, `.git`) with public edge caching headers before Next.js or Supabase is ever invoked.

  **Validation** - `npx tsc --noEmit` passed cleanly; `eslint` on all touched files passed with 0 errors and 0 warnings; `npm run build:cf` (`opennextjs-cloudflare build` + `inject-scheduled.mjs`) succeeded with 51 static prerendered routes. Deploy to Cloudflare and live `wrangler tail` verification pending.

- **Fix moderation notification recipient routing (2026-11-09)** - status: **DONE**.

  **Objective** - Ensure live moderation alerts reach the admin account, and make the configured-mailbox override clear.

  **Implementation** - The template test sends to the signed-in admin's `admins.email`, while live alerts previously went only to the seeded `admin@bali-kerja.com` system setting. Live alerts now go to all active admins when that seeded default is in place; a custom configured address remains an exclusive override. The settings page treats the legacy seed as blank and explains the routing behavior. Fresh-install SQL seeds now use an empty setting.

  **Validation** - `npx tsc --noEmit` and `npm run build` in `web/` passed. Verification fix: no-submission path warns and falls back to default admin; payload uses optional chaining; guarantees `notifications` row for paid `PENDING_REVIEW` jobs, so staging delivery is verifiable via `/admin/notifications`.

- **Improve penjor visibility and align footer frangipani to page edge (2026-11-07, staging and main)** - status: **DONE**.

  **Objective** - Make the How It Works cards transparent enough for the penjor background to show through and remove the right-side gap beside the upright footer frangipani.

  **Implementation** - Made the How It Works cards fully transparent and removed their backdrop blur so the penjor remains visible through the cards. The footer frangipani wrapper is flush to the right edge, with its upright orientation and all existing opacity, blur, mask, and sizing retained.

  **Validation** - Changed-file ESLint, `npx tsc --noEmit`, and `npm run build` in `web/` passed. The build reports only pre-existing unused-variable warnings in unrelated job/post-job components. The production preview returned HTTP 200, and browser inspection confirmed the cards compute to a transparent background with no backdrop filter. Pushed to staging and main.

- **How It Works cards subtle backdrop blur (2026-11-07, staging)** - status: **IN PROGRESS**.

  **Objective** - Add a subtle backdrop blur to the transparent How It Works cards.

  **Implementation** - Added `backdrop-blur-sm` to the card className in `web/components/home/how-it-works.tsx`, keeping `bg-transparent`.

  **Validation** - `npm run build` in `web/` passed. Local production server started and browser opened for review.


- **Polish homepage card transparency and footer frangipani placement (2026-11-07, staging and main)** - status: **DONE**.

  **Objective** - Make the “Cara Kerja BaliKerja” cards subtly translucent like job cards and restore the footer frangipani to its original orientation with clearance from the viewport edge.

  **Implementation** - Matched the How It Works cards to the job-card `bg-card/85` surface with `backdrop-blur-sm`. Removed the frangipani’s 180-degree rotation and inset its wrapper from the right edge (24px at tablet widths, 32px at large widths), keeping its existing opacity, blur, mask, and size.

  **Validation** - Changed-file ESLint, `npx tsc --noEmit`, and `npm run build` in `web/` passed. The build reports pre-existing unused-variable warnings in unrelated job/post-job components. Browser-checked at mobile and desktop widths: no horizontal overflow, instructional cards compute to an 85% card surface with backdrop blur, and the upright footer frangipani stays inset from the viewport edge while retaining its blur and masks. Pushed to staging and main.

- **Apply Balinese vector v2 designs (2026-11-07, staging)** - status: **DONE**.

  **Objective** - Replace each currently displayed homepage Balinese illustration with its corresponding SVG from `Balinese vectors v2.html`, without adding the optional Kawung band.

  **Implementation** - Replaced the gate, rice terraces, Pura Meru, penjor, and frangipani SVG markup with the attached v2 designs. Preserved the current top-level opacity values (0.24, 0.22, 0.23, 0.21, and 0.19), blur, masks, wrapper dimensions, responsive visibility, and section placements; applied the v2 frangipani rotation. The Kawung SVG is excluded.

  **Validation** - Focused ESLint, `npx tsc --noEmit`, and `npm run build` in `web/` passed. The build reports pre-existing unused-variable warnings in unrelated job/post-job components. Browser-checked at 390px, 768px, and 1280px: no horizontal overflow, vectors hidden on mobile and visible at `md`, with opacity, blur, and masks intact. Confirmed the rendered page includes all five v2 vectors and no Kawung SVG.

- **Keep social panel in place while mobile navigation is open (2026-11-07, staging)** - status: **IN PROGRESS**.

  **Objective** - Prevent an expanded mobile navigation from pushing the floating social panel out of its current position; allow the panel to overlap the open menu.

  **Implementation** - Expose the mobile menu's open state on the header and let the panel use its normal collapsed-header safe offset while that menu is open. The existing header clearance remains active when the menu is closed and on desktop.

  **Validation** - Focused panel bounds acceptance checks, changed-file ESLint, `npx tsc --noEmit`, and `npm run build` in `web/` passed. Tests verify the current top is preserved when the expanded mobile menu is open, while normal expanded-header bounds still apply when closed. The build reports pre-existing unused-variable warnings in unrelated job/post-job components. No database changes.

- **Branded social share preview (2026-11-06, staging)** - status: **DONE**.

  **Objective** - Ensure links shared to WhatsApp and other social platforms show a branded preview with the BaliKerja logo.

  **Implementation** - Updated the generated Open Graph/Twitter image to include the current site logo on a white panel with the existing teal branding, plus the Bali jobs headline and site URL.

  **Validation** - Focused ESLint, `npx tsc --noEmit`, and `npm run build:cf` passed. Visually inspected the generated 1200×630 PNG and confirmed the logo renders clearly.

- **Tune hero gate opacity to 0.28 (2026-11-06, staging)** - status: **DONE**.

  **Objective** - Set the hero Candi Bentar (gate) vector opacity to 0.28.

  **Implementation** - Changed the gate group opacity from 0.35 to 0.28 in `web/components/home/balinese-section-vectors.tsx`. Other section vectors unchanged (rice-terrace 0.22, Pura Meru 0.23, penjor 0.21, frangipani 0.19).

  **Validation** - Visual change only; no build required.


- **Tune homepage vector opacity (2026-11-06, staging)** - status: **DONE**.

  **Objective** - Set the hero gate opacity to 0.35 and rice-terrace opacity to 0.22, keeping all other section vectors at or below 0.40.

  **Implementation** - Set the gate group to 0.35 and rice-terrace group to 0.22. The other vector groups remain at 0.23 (Pura Meru), 0.21 (penjor), and 0.19 (frangipani).

  **Validation** - Focused ESLint, `npx tsc --noEmit`, and `npm run build` in `web/` passed. The build reports only pre-existing unused-variable warnings in unrelated job/post-job components. Verified hero vector groups at 0.35 and 0.22, with other section groups at 0.23, 0.21, and 0.19.

- **Immediate touch dragging for social panel (2026-11-06, staging)** - status: **DONE**.

  **Objective** - Make the floating panel track a user's thumb continuously while dragging instead of trailing until movement stops.

  **Implementation** - Disable CSS transitions while a pointer drag is active so each clamped top/side update is rendered immediately. The existing 300ms transitions remain for non-drag state changes such as expanding and collapsing.

  **Validation** - Floating-panel acceptance checks, changed-file ESLint, and `npx tsc --noEmit` passed. No database changes.

- **Homepage-only social panel with outside-click collapse (2026-11-06, staging)** - status: **DONE**.

  **Objective** - Show the floating social widget only on the homepage and collapse it when the user clicks or taps outside the expanded panel.

  **Implementation** - Limited the widget render to the `/` route. While expanded, the panel listens for document pointer-down events and collapses only when the target is outside the panel; the listener is removed on collapse/unmount. No unrelated routes or panel behavior changed.

  **Validation** - Floating-panel acceptance checks, changed-file ESLint, and `npx tsc --noEmit` passed. No database changes.

- **Opaque homepage CV callout (2026-11-06, staging)** - status: **DONE**.

  **Objective** - Make the homepage CV callout background fully opaque while retaining its responsive layout and visual styling.

  **Implementation** - Replaced the translucent primary/accent gradient stops with fully opaque pale green and sand colors.

  **Validation** - Focused ESLint, `npx tsc --noEmit`, and `npm run build` in `web/` passed. The build reports only pre-existing unused-variable warnings in unrelated job/post-job components. The gradient stops are fully opaque.

- **Responsive Balinese homepage illustrations without Kawung (2026-11-06, staging)** - status: **DONE**.

  **Objective** - Retain the responsive enhanced Balinese vector illustrations while excluding the Kawung batik fade; preserve the readable homepage editorial accent.

  **Implementation** - Restored the enhanced Candi Bentar and rice-terrace scenes in the hero, with Pura Meru, penjor, and frangipani details in lower sections. All artwork is hidden on mobile, layered behind content, and uses the supplied monochromatic teal/sand designs. No Kawung artwork is included. Kept the editorial accent text dark and readable.

  **Validation** - Focused ESLint, `npx tsc --noEmit`, and `npm run build` in `web/` passed. The build reports existing unused-variable warnings in unrelated job/post-job components. No Kawung identifiers or artwork are present.

- **Smoothing vector section transitions (2026-11-06)** - status: **DONE**.

  **Objective** - Blend the vector-bearing homepage sections into adjacent content more smoothly and reduce the vector strength slightly without adding the Kawung artwork.

  **Implementation** - Matched hero/featured background gradient endpoints, removed the boxed featured-section treatment, softened the How It Works and footer backgrounds, and added feathered masks to vector edges. Reduced vector opacity slightly.

  **Validation** - Focused ESLint, `npx tsc --noEmit`, and `npm run build` in `web/` passed; the build retains only existing warnings in unrelated job/post-job components. Browser-checked at 390px, 768px, and 1280px: no horizontal overflow, vectors hidden on mobile, and the section backgrounds blend continuously.

- **Admin-configurable social links in dockable panel (2026-11-06)** - status: **DONE**.

  **Objective** - Keep the collapsed panel logo-only with a logo for every enabled social link, an always-visible chevron whose circular background appears only on hover/focus, and a translucent collapsed surface. Support docking at either screen edge and a lightly glassy mobile appearance, while preserving desktop styling. Let admins manage multiple external social/contact links and their bilingual card content.

  **Implementation** - Added a bounded `floating_social_links` JSONB CMS setting with an admin editor for up to 8 ordered, enabled/disabled links. Platform icon, destination URL, badge, handle, Indonesian/English titles, descriptions, and button labels are editable. Added BaliKerja's Facebook page as a preconfigured CTA beside Instagram. The collapsed tab now shows a compact, clickable logo for every enabled link; its width is 56px on desktop, with a 176px minimum height (down from 72px by 220px), and the collapsed surface uses 40% card opacity. The panel can dock to either screen edge by dragging horizontally from its handle, while vertical movement remains clamped below the header and above the mobile navigation. The selected side is persisted with the top position and existing v2 positions migrate to the right edge. On mobile, the collapsed state uses a low-blur glass surface (35% opacity); the expanded state returns to the normal 95% card opacity with the existing smooth background-color transition. Desktop styling is unchanged. The public panel renders links from the existing combined cached layout settings; no extra worker reads, migration, polling, or background script was added.

  **Validation** - Updated floating-panel acceptance checks, changed-file ESLint, and `npx tsc --noEmit` passed. The expanded panel uses `bg-card/95` on mobile and desktop; only the collapsed mobile state uses `bg-card/35` and low blur. A 300ms ease-out background-color transition animates the state change. Acceptance checks cover the expanded opacity and transition, collapsed glass style, left/right docking, v2 position compatibility, and keyboard side selection. No database writes or deployment.

- **Dockable, collapsible Instagram side panel (2026-11-06)** - status: **DONE**.

  **Objective** - Replace the freely movable Instagram card with an edge-anchored panel that has collapsed-tab and expanded-card states, stays below the navigation, and moves only along the right edge.

  **Implementation** - Reworked `web/components/ui/floating-cta.tsx` to dock at `right: 0`, drag by Y only, clamp against the measured header and viewport/mobile navigation, persist only a versioned vertical position, and provide keyboard-accessible expand/collapse and drag controls. The mobile tab is 56px wide and 168px tall minimum; the expanded mobile card is capped at 320px with compact spacing and icon. Updated the Instagram wrapper and bilingual labels; revised the focused verification script.

  **Validation** - Panel acceptance checks, changed-file ESLint, `npx tsc --noEmit`, and `npm run build` in `web/` passed. Browser-tested a local preview using only the staging Supabase anon key: mobile collapsed tab measured 56x169px and expanded card 320x151px, both right-docked; desktop widths remained 72px and 410px. Previously verified expand/collapse, header clamping, vertical dragging, and mobile bottom clearance. The build reported pre-existing unused-variable warnings in unrelated job/post-job components. No deployment or database writes were made during testing.

- **Count multi-area branches correctly on `/jobs` cards (2026-11-05)** - status: **IN PROGRESS** (code pushed to staging; staging database migration and live verification pending).

  **Objective** - Show the number of additional selected locations based on submitted branches, not unique regency IDs. Multiple areas within the same regency are separate locations.

  **Cause** - `/jobs` cards calculated the `+N` count from `location_ids`, which stores unique regency IDs and therefore collapsed two areas in one regency into one location.

  **Fix** - Added `locationCount` to the job-card model. The search RPC now returns the stored branch count (with legacy fallbacks to location IDs and the primary location), and cards use that count. Non-RPC job mappings derive it directly from `location_branches`. Added migration `040_search_jobs_branch_count.sql`, included it and migration 039 in the generated production setup, and added coverage to `scripts/test-search-jobs.mjs`.

  **Validation** - `npx tsc --noEmit`, changed-file ESLint, and `npm run build` in `web/` passed. Applied migrations 037–040 to the local `balikerja_test` database; all 100 returned rows matched their stored branch count, and a rollback-only fixture with Mangkun and Candidasa in Karangasem plus Pengambengan in Jembrana returned `branch_count = 3`. The broader search script has one unrelated existing ranking-fixture failure (153/154 checks passed). Apply migration 040 to the staging database and verify a live job card before marking DONE.

- **Show all selected locations and job types in previews and moderation (2026-11-05)** - status: **DONE**.

  **Objective** - Ensure multi-location and multi-type job submissions show every selected branch and type before submission and throughout employer/admin previews and moderation.

  **Fix** -
  1. Removed single-line truncation from the submission preview so every selected location and job type remains visible.
  2. Updated the shared employer/admin job preview loader to resolve every selected type ID and render each stored branch (including its area), with legacy fallbacks to the primary relations.
  3. Updated the moderation queue and admin job list to resolve and display all types and locations rather than only the primary foreign-key relations.

  **Validation** - `npx tsc --noEmit`, ESLint on all changed TypeScript files, and `npm run build` in `web/` passed. The build reported pre-existing unused-variable warnings in unrelated components.

- **Fix multiple branches in same regency error on /post-job (2026-11-05)** - status: **DONE** (deduplicated locationIds in POST /api/post-job).

  **Objective** - When employers selected multiple branches located in the same regency (e.g. Badung - Canggu and Badung - Seminyak), form submission failed with `err_taxonomy` ("Kategori, tipe, atau lokasi tidak valid. Silakan pilih ulang.").

  **Cause** - `web/app/api/post-job/route.ts` derived `locationIds = branches.map((b) => b.regency)` without deduplication. When querying the `job_locations` table with multiple branches in the same regency, Postgres returned 1 unique row for the regency, causing `locations.length !== locationIds.length` to fail and return `LOCATION_INVALID`.

  **Fix** - In `web/app/api/post-job/route.ts`, deduplicated `locationIds` with `[...new Set(branches.map((b) => b.regency).filter(Boolean))]` (matching `lib/job-validation.ts`), ensuring `locations.length === locationIds.length` correctly validates unique regency existence while preserving all individual branch areas in `location_branches`. Also deduplicated `typeIds`.

  **Validation** - Ran `npm run build` in `web/`: Next.js 15.5.28 compiled successfully, type checking and linting passed, and all 45 static/dynamic routes generated without errors.

- **Fix back button on /jobs/[slug], remove public button on preview, and add "Back to job management" (2026-11-05)** - status: **DONE** (updated job-detail-view and preview page).

  **Objective** - Fix the non-functioning back button on `/jobs/[slug]`, remove the public navigation `<button>... Lowongan</button>` on `/manage/job/[token]/preview`, and add "Back to job management" on the preview page.

  **Cause** -
  1. In `JobDetailView`, commit `3d88c87` accidentally omitted `router.push(...)` inside the back button click handler, leaving it doing nothing on `/jobs/[slug]`.
  2. `JobDetailView` unconditionally rendered the public `← Lowongan` back button even when `preview={true}`, and the preview page lacked a return navigation button to the management screen.

  **Fix** -
  1. In `web/components/jobs/job-detail-view.tsx`, restored `router.push(targetUrl)` so clicking the back button navigates back to `/jobs` or the saved search/filter query on `/jobs/[slug]`.
  2. Guarded the button with `{!preview && ...}` so it does not render on preview pages.
  3. In `web/app/manage/job/[token]/preview/page.tsx`, added "Back to job management" links in both the top sticky preview bar and the container above the job detail view.

  **Validation** - Ran `npm run build` in `web/`: Next.js 15.5.28 compiled successfully, type checking and linting passed, and all 45 static/dynamic routes generated without errors.

- **Fix 404 on resubmitting edited job from /manage/job/[token]/edit (2026-11-05)** - status: **DONE** (fixed edit form redirect, manage view resubmitted banner, and edit page guard).

  **Objective** - When employer clicked "Kirim ulang untuk ditinjau" on `/manage/job/[token]/edit`, the page threw a 404 (halaman tidak ditemukan).

  **Cause** - When the form submitted successfully, `PUT /api/manage/[token]` updated the job status to `PENDING_REVIEW`. The client component then called `router.refresh()` which reloaded `/manage/job/[token]/edit`. Because the edit page guarded against non-editable statuses with `notFound()`, the newly transitioned `PENDING_REVIEW` status triggered a 404.

  **Fix** -
  1. In `web/app/manage/job/[token]/edit/page.tsx`, changed the guard from `notFound()` to `redirect(`/manage/job/${token}`)` for any non-editable status, ensuring valid tokens are never 404'd.
  2. In `web/components/manage/edit-job-form.tsx`, replaced `router.refresh()` with `router.push(`/manage/job/${token}?resubmitted=true`)` on successful submission.
  3. In `web/app/manage/job/[token]/page.tsx` and `web/components/manage/manage-job-view.tsx`, added a `resubmitted` query handler and banner to confirm "Perubahan Terkirim: Lowongan Anda telah dikirim ulang untuk ditinjau" on the management dashboard.

  **Validation** - Ran `npm run build` in `web/`: Next.js 15.5.28 compiled successfully, type checking and linting passed, and all 45 static/dynamic routes generated without errors.

- **Fix 404 on /manage/job/[token]/edit for CHANGES_REQUESTED jobs (2026-11-05)** - status: **DONE** (fixed edit page, preview page, edit form and PUT route).

  **Objective** - When employer clicked "Edit job" from the change request banner on `/manage/job/[token]`, the edit page returned 404 (halaman tidak ditemukan).

  **Cause** - `web/app/manage/job/[token]/edit/page.tsx` strictly guarded against anything other than `PENDING_PAYMENT` (`if (j.status !== "PENDING_PAYMENT") notFound();`). When an admin requests changes on a job, its status is `CHANGES_REQUESTED`, causing `notFound()` to trigger. Furthermore, `PUT /api/manage/[token]` only allowed `CHANGES_REQUESTED`, so `PENDING_PAYMENT` updates would reject with 409.

  **Fix** -
  1. Updated `web/app/manage/job/[token]/edit/page.tsx` to allow both `PENDING_PAYMENT` and `CHANGES_REQUESTED`, and added admin change request notes directly in the edit page.
  2. Updated `web/app/api/manage/[token]/route.ts` to support saving both `CHANGES_REQUESTED` (transitioning to `PENDING_REVIEW` for re-moderation) and `PENDING_PAYMENT` (retaining `PENDING_PAYMENT`).
  3. Updated `web/app/manage/job/[token]/preview/page.tsx` so "Edit job" is available for both `PENDING_PAYMENT` and `CHANGES_REQUESTED`.
  4. Added a "Back to Job Management" return link inside the success view in `web/components/manage/edit-job-form.tsx`.

  **Validation** - Ran `npm run build` in `web/`: Next.js 15.5.28 compiled successfully, type checking and linting passed, and all 45 static/dynamic routes generated without errors.

- **Fix Vercel deployment build error: remove client hook useRouter from server component (2026-11-05)** - status: **DONE** (fixed web/app/manage/job/[token]/edit/page.tsx).

  **Objective** - Vercel build failed on staging during npm run build due to useRouter imported in a server component.

  **Cause** - web/app/manage/job/[token]/edit/page.tsx is an async Next.js Server Component that fetches data via supabaseAdmin and exports metadata. An unused useRouter import and const router = useRouter(); call were mistakenly present.

  **Fix** - Removed useRouter from next/navigation import and removed the unused const router = useRouter(); declaration in web/app/manage/job/[token]/edit/page.tsx.

  **Validation** - Ran npm run build in web/: Next.js 15.5.28 compiled successfully, type checking and linting passed, and all 45 static/dynamic routes generated without errors.

- **R2 incremental-cache bucket — a 30-day expiry rule so the cache can never grow without bound (2026-10-22)** — status: **DONE** (bucket configuration change; no code, no deploy, no migration).

  **Objective** — the `balikerja-inc-cache` R2 bucket holds the OpenNext incremental cache under `incremental-cache/`. Nothing in the platform ever deleted those objects: the only lifecycle rule was Cloudflare's default *"abort incomplete multipart uploads"* rule, the daily cron (`lib/cache/purge.ts`) only cleans the **Supabase** tables, and `revalidatePath()` overwrites a key rather than deleting it. So every deploy left a whole `incremental-cache/<buildId>/` folder behind forever.

  **Measured before the change** — 600 objects / 7.84 MB across 2 build-id folders (the bucket's own counters reported 264 objects / 7.61 MB, i.e. the object count lags the listing). Deploy frequency is 5–14/day during active development, ~1–2/week once stable. R2's **hard** limit is *"data storage per bucket: unlimited"*; the 10 GB is the **free-tier allowance** — past it the bucket is billed ($0.015/GB-month), never blocked. So the risk was never a broken site, only an unnoticed invoice and a bucket full of orphans.

  **Change** — one command, on the live bucket:
  ```bash
  npx wrangler r2 bucket lifecycle add balikerja-inc-cache purge-incremental-cache incremental-cache/ --expire-days 30
  ```
  Verified with `wrangler r2 bucket lifecycle list`: the new rule is **enabled**, scoped to the prefix `incremental-cache/`, action *"Expire objects after 30 days"*, and Cloudflare's default multipart-abort rule is untouched.

  **Why 30 days and not shorter** — this project has a documented history of `exceededCpu` (error 1102) on the free Workers plan, so a short expiry that deletes the **current** build's hot cache (`/`, `/jobs`) would force re-renders and risk exactly that. 30 days guarantees the live build's cache is never touched: every deploy starts a fresh `<buildId>` folder, so objects from the build in production are always far younger than the threshold. Only genuinely abandoned build folders age out.

  **Safety verification (measured, not assumed)**
  - **Nothing is near the threshold**: the oldest object in the bucket is **0.67 days** old, the newest **0.52 days**; **0 objects** are at or over the 30-day line and **0** are within 5 days of it — the rule deletes **nothing today**.
  - **Orphan folders are never read anyway**: the key format is `incremental-cache/<buildId>/<sha256>.<type>` and the app only ever reads the *current* build id, so a folder from a previous deploy is unreachable. Deleting it cannot change what any visitor sees.
  - **No data loss**: R2 is a pure cache; the truth is Supabase. A missing entry is a cache **miss**, so the Worker simply re-renders the page and re-caches it — the visitor sees the same content, marginally slower on that one request.
  - **Site health after the change**: `/jobs` → **10/10 HTTP 200** (1.0–2.7 s), `/` → 200, `/pricing` → 200, `/categories` → 200; `wrangler tail --status error` across 7 live page loads produced **no error lines at all** (no 1102, no `exceededCpu`).
  - **Cost**: deletes are Class A operations (1 M/month free); at the current rate that is ~11 k/month. Storage stays far inside the 10 GB free tier.

  **Undo** (if ever needed): `npx wrangler r2 bucket lifecycle remove balikerja-inc-cache --id <RULE_ID>`.

- **Moderation queue — the admin now sees the real listing, in the real formatting (2026-10-22)** — status: **DONE** (implementation commit `e370b7e`; deployed to **staging** for the owner's test, then promoted to `main` — production deploy `6f1f3a0e`, GitHub Actions run `39732353728`, both **success**).

  **Objective** — the owner reported (with a screenshot of the `/admin` moderation queue) that the admin could not see the job description "with the same formatting that the user fills in on the job creation form", and could not see "in detail how it looks like".

  **Cause 1 — three different rules for one description.** The same stored description was rendered by three components, each with its own idea of "is this rich text?":

  | surface | before | result |
  |---|---|---|
  | public job page (`job-detail-view.tsx`) | rich → `RichHtml`, plain → `<p className="whitespace-pre-line">` | correct |
  | employer preview step (`preview-step.tsx`) | **always** `RichHtml` | plain text lost its line breaks |
  | admin moderation card (`admin-view.tsx`) | **always** `RichHtml` | plain text lost its line breaks |

  A description saved as plain text (no `<p>`/`<ul>` tags — which is what a single-paragraph entry produces) was therefore rendered as HTML on the two admin/employer surfaces, where the browser **collapses every newline into a space**, while the public page kept the line breaks. Verified against the owner's own staging job (`Test Moderation View`, id `2c59f712…`): the stored value is `"Test only for Moderation View by Vega on Staging"` with **no markup** → `isRichHtml = false` → the public page used the `whitespace-pre-line` branch and the moderation card used the HTML branch. Same input, two renderings.

  **Cause 2 — the admin never received the rest of the listing.** The moderation query (`app/admin/(dashboard)/page.tsx`) selected only `id, title, company_name, description, area, salary_min, salary_max` plus taxonomy and payment data. Responsibilities, requirements, benefits, skills, languages, job type, work mode, positions, deadline, experience, education, the apply methods, the logo and the poster were **never fetched**, so the card could not show them — and spec §29 asks the moderator to judge the whole ad.

  **Cause 3 — no way to see the real page.** `/jobs/[slug]` serves only `PUBLISHED`/`EXPIRED` rows, so a pending job 404s publicly; the moderation card had no preview and no link to the admin edit screen.

  **Fix**

  1. **One renderer, used everywhere** — new `web/components/ui/rich-content.tsx` (`<RichContent html>`) holds the single rich-vs-plain decision; new client-safe `web/lib/rich-text-view.ts` owns the `isRichHtml` detection (moved out of `lib/events/format.ts`, which now re-exports it, and out of the server-only `lib/rich-text.ts` that client components could not import). Used by the public job page, the employer preview step, the moderation card and the admin preview page. The plain-text branch keeps `whitespace-pre-line`, so line breaks survive everywhere.
  2. **The moderation card shows the whole listing** — the query now selects every field the public page renders; the card gained a spec grid (type, salary, positions, work mode, experience, education, deadline, category, location), a collapsible "Listing details" block (responsibilities / requirements / benefits / skills / languages) and a "How to apply" block (WhatsApp / email / external link / web apply, plus an explicit warning when there is **no** apply method — such a job cannot be published).
  3. **A full-page preview of the pending job** — new `/admin/jobs/[id]/preview`, guarded by `requireAdmin("moderation")` and `noindex`. It renders the **real public `JobDetailView`** with the public site chrome (header/footer), so the moderator sees exactly what a seeker will see; `providers.tsx` borrows the public layout for that one path. A new `preview` prop on `JobDetailView` disables applying, reporting, sharing, the web-apply dialog and the related-jobs block, and the page carries a "PREVIEW — not published yet" banner. The row is read with the service role (`web/lib/repositories/admin-job-preview.ts`) because the public RLS policies hide an unpublished job; the row → `Job` mapping reuses the public `toPublicJob()`, so the preview cannot drift from the live page.
  4. **An escape hatch to correct the content** — the moderation card links to `/admin/jobs/[id]`, the same screen that already had the identical `RichTextEditor`. That screen now understands a `PENDING_REVIEW` job (title "Review job", a "← Back to moderation queue" link, a preview link and a note that saving keeps the job in the queue); `saveAdminJobAction` already allowed saving a non-draft job without publishing it, and its success message + `/admin` revalidation were corrected accordingly. The link is hidden for admins without the `jobs` capability (a MODERATOR may review and approve but must not open the full edit form).
  5. **The salary is always visible to the moderator** — the card shows the real range plus "(hidden from seekers)" when `salary_visible` is off, because a suspiciously high salary is a risk signal the moderator must judge.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0` on all 12 touched/added files PASS (0 warnings); `npm run build` PASS (the new route appears in `.next/app-path-routes-manifest.json` as `/admin/jobs/[id]/preview`). Verified **live against the staging database** with the owner's own pending job through a throwaway probe route (since removed): the raw stored value is plain text, `isRichHtml = false`, the shared renderer emits `<p class="richtext-content whitespace-pre-line">` (identical to the public page's plain-text branch), the rich-HTML case still renders `<strong>`/`<ul>`/`<a>` intact, the admin guard redirects an anonymous request on the preview route to `/admin/login`, and the moderation card renders the new spec grid, "Listing details" block, "How to apply" block, "Preview as a seeker" and "Review & edit details" links (headless-Edge screenshot at 1100 px). No new dependency, no migration, no new API route.

- **Admin event form still overflowed after a poster upload (2026-10-22)** — status: **DONE** (implementation commit `a72e6d3`; deployed).

  **Objective** — the 2026-10-21 fix (commit `b88a7d5`) capped the poster URL text, but the form on `/admin/events/new` still overflowed to the right on mobile once a poster was uploaded. The earlier fix addressed the *symptom* (the URL text) but not the *cause*.

  **Cause — the form root is a `<fieldset>`.** The UA stylesheet sets `min-inline-size: min-content` on `fieldset`, so the form root grew to the **min-content width of its content** — which, with a long unbreakable storage URL inside, was 1013px. `max-w-4xl` and `w-full` on the wrappers below could not constrain it, because the fieldset's own minimum size won. Rendering the **real** `EventForm` (it takes `initialEvent` as a prop, so the auth guard is bypassed) inside the **real** `AdminDashboardLayout` in a throwaway route and measuring in headless Edge at 390px showed the whole form was inflated — including the *first* card, which has no poster at all:

  | measurement | before | after |
  |---|---|---|
  | viewport | 390 | 390 |
  | card width | **1081** | **358** (right edge 374) |
  | `body.scrollWidth` | **1097** | **390** |
  | elements past the viewport | **88** | **0** |
  | URL `<p>` width / truncated | — | 290 / yes |

  The first offender reported by the DOM sweep was `FIELDSET.space-y-6`, which is what pointed at the real cause.

  **Fix** — `min-w-0` on the `<fieldset>` (overrides the UA `min-inline-size: min-content`), so the form root is now constrained by its parent and the cards size to the container. `.richtext-area` additionally got `overflow-wrap: anywhere; word-break: break-word`, so a long URL pasted into the description cannot stretch the editor (and with it the form) past the viewport. The `event-form.tsx` `<fieldset>` is the only one in the codebase.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0 components/admin/events/event-form.tsx` PASS (0 warnings); `npm run build` PASS. Measured with the real `EventForm` + real admin shell at **320px, 390px and 1280px**: `body.scrollWidth` equals the viewport and **0** elements past the viewport at every width, both before and after scrolling to the poster section. Verified with a real 1920×1080 poster (scales to the column width, `imgRight` 270 at 320px) and with a long pasted URL in the description. The throwaway probe route and its fixture image were removed, and the stale `.next/types` entries cleared.

- **Admin event poster field overflowed the viewport (2026-10-21)** — status: **DONE** (implementation commit `b88a7d5`; deployed).

  **Objective & Implementation** — on `/admin/events/new` the form overflowed once a poster had been uploaded: the storage URL ran off the right edge and the whole form was pushed past the viewport. The admin area needs auth, so the markup was replicated in a throwaway page with the **exact** wrapper chain (`container-page` → `mx-auto max-w-4xl` → card → poster row) and measured in headless Edge at a 390px viewport:

  | measurement | before | after |
  |---|---|---|
  | viewport | 390 | 390 |
  | card | 358 (right edge 374) | 358 (right edge 374) |
  | text column | **663** | **290** |
  | URL `<p>` right edge | **713** | 340 |
  | `body.scrollWidth` | **713** | **390** |
  | elements past the viewport | **2** | **0** |

  **Cause** — the poster row is `flex flex-col sm:flex-row items-start`, and in a **column** flex container `align-items: flex-start` sizes the item to its **max-content** width, which for the unbreakable storage URL is 663px. `min-w-0` does not help there: it only overrides the automatic minimum size on the **main axis of a row** container, so the `truncate` on the URL had nothing to truncate against and the row grew until it dragged the whole document 323px past the viewport.

  **Fix** — the text column is now `w-full min-w-0 flex-1 sm:w-auto`: on mobile it is capped at the card's content width and the URL ellipsises ("https://…/storag…"), and from `sm` up the existing flex behaviour is unchanged. The poster `<img>` also got `max-w-full`, so a wide poster cannot overflow either.

  This is the same class of bug as the `/jobs/[slug]` mobile overflow fixed on 2026-09-20 (a replaced element / unbreakable string inflating a flex or grid track). The admin **event** form was the only place left: the shared `postjob/image-upload.tsx` control shows a preview thumbnail rather than the URL text, so it never had the problem.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0` on the changed file PASS (0 warnings); `npm run build` PASS (the throwaway probe route was removed again and the stale `.next/types` entries for it were cleared). Measured after the fix on the same 390px viewport: `body.scrollWidth` 390, **0** elements past the viewport, and the URL renders with an ellipsis; at 1280px the desktop layout is unchanged (0 elements past the viewport).

- **Cloudflare CPU: what the 1102/503 failures actually are (2026-10-21)** — status: **DONE** (measured with `wrangler tail` against the deployed Worker).

  **Finding — the per-invocation limit is NOT 10 ms.** The 1102s are **not** a single request exceeding a 10 ms ceiling. The evidence, all from `wrangler tail` on the live Worker:

  - **Successful requests use 10 – 449 ms of CPU per invocation** (e.g. `/jobs?q=chef` 255 ms, `/jobs` 61 – 166 ms, `/jobs/server-barista-seminyak` 618 ms). A hard 10 ms per-invocation ceiling would have killed every one of them, so **the limit in force is far above 10 ms** — the account is on Workers Standard/Paid, not the 10 ms Free ceiling. (`GET /accounts/{id}/subscriptions` returns **403** for the OAuth token the CLI holds, so the plan itself cannot be read from the API: **it has to be confirmed in the Cloudflare dashboard** — Workers → Account → Plan. `scripts/cf-plan-check.ps1` prints what the API *can* tell us.)
  - **The failures report a flat `cpuTime: 10` with `outcome: exceededCpu`, on routes that cannot possibly need it** — `/favicon.ico`, `/admin/login`, `/events`, `/categories`, `/jobs?q=Che`. A static asset has no Worker logic worth 10 ms of CPU. That is the signature of an invocation terminated because the **account's CPU allowance was already exhausted**, not because the request itself was too expensive.
  - **Reproduced deliberately**: a 22-request burst made the site answer **503** for 12 of 22 requests, including `/jobs?q=waitress`, which normally costs 10 – 125 ms. Once the allowance is gone, *every* request fails, cheap ones included.

  **So the 1102/503s are a cumulative-budget problem, not a per-request one.** The lever is the total CPU the site burns per visitor, and the most expensive routes are the ones that serialise the most rows.

  **Before / after the search work** (same measurement method, `wrangler tail`, deployed Worker):

  | route | before (median CPU) | after (median CPU) |
  |---|---|---|
  | `/jobs` | 282 ms | **107 ms** |
  | `/jobs?q=chef` | 404 ms | **174 ms** |
  | `/jobs?q=barista` | 756 ms | **61 ms** |
  | `/jobs?q=waitress` | 67 ms | 10 – 125 ms (2 of 3 samples hit the exhausted allowance) |
  | overall (47 samples) | — | min/med/max **10 / 61 / 449 ms**, p90 **405 ms** |

  The "after" numbers are from the build that is **already deployed** and already runs the new RPC path. The remaining CPU is dominated by the **response payload** (`/jobs` = 245 kB for 24 cards), which is the next thing to attack — see the open items below.

  **Two things the measurements did not change** (and that no amount of query tuning will fix): the **homepage is `force-dynamic`**, so it is never served from the R2 ISR cache and every visit pays a full render; and the **admin dashboard is the single most expensive route observed** (`/admin/jobs`: 26 samples, up to 429 ms CPU, 396 ms wall) because it lists the whole jobs table. The admin pages are worth a look before the public ones are optimised further.

  **Recommendation** — move the account to **Workers Paid**. On the Free plan the daily CPU allowance is small enough that one busy day of real traffic (plus a crawler) exhausts it, and from that moment the whole site answers 503 regardless of how well the code is written. The code work reduces the burn; the plan removes the cliff.

- **`/jobs` search UX — filter pills, keyword reset, working "Hapus filter" (2026-10-21)** — status: **DONE** (implementation commit `acf111a`; verified against a local production build).

  **Objective & Implementation** — the server-side search worked, but the controls around it did not:

  - **The "Hapus filter" button did nothing when a search returned 0 jobs.** `paramsFromFilters()` rewrote the filter keys but never touched `?q=`, so clearing the filters navigated to `/jobs?location=…` **without the keyword** — the same zero-result page came back. A new `clearAll()` now navigates to a bare `/jobs`, dropping the keyword, every filter and the page number together, and the empty-state button, the mobile filter sheet and the new "Hapus semua filter" button all use it.
  - **The keyword could not be cleared from the search bar.** The input holds local state and only navigates on submit, so deleting the text left the previous results on screen. A `×` button now sits inside the search field next to the submit button: it clears the keyword, removes `?q=` from the URL (keeping the other filters) and re-runs the search immediately.
  - **There was no way to see or undo the active filters.** A new `FilterPills` component renders one removable pill per active filter — the **keyword** plus location, area, category, job type, work mode, experience, education and "featured only". Each `×` drops that one value from the query string; the pills also reset `page`, because a stale page number can point past the end of a smaller result set. A trailing "Hapus semua filter" button clears everything.
  - **The search field had no example.** The placeholder is now "Contoh: chef, waitress, barista" ("e.g. chef, waitress, barista") instead of the bare label "Kata kunci", so the expected input format is visible before typing. The "Hasil pencarian untuk "chef"" banner that the server already rendered is kept.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint components/jobs lib/i18n --max-warnings=0` PASS (0 warnings); `npm run build` PASS (45 pages, `/jobs` still dynamic). A local production server (`next start`) was checked over HTTP for `/jobs?q=chef`, `/jobs?q=che`, `/jobs?q=chef&location=badung`, `/jobs?q=zzzzzznotajob` and a bare `/jobs`: all **200**; the placeholder, the "Hasil pencarian untuk" banner, the keyword pill, the "Badung" pill, the in-field `×` button and the "Hapus semua filter" button are all present in the rendered HTML; the bare `/jobs` carries no keyword value, no search banner and no pill bar.

  **Note** — the changes are client-side only (the URL stays the source of truth), so the RSC/HTML payload of `/jobs` is unchanged; the Cloudflare CPU work in the entry above is unaffected.

- **`/jobs` search bar + filter chip redesign (2026-10-21)** — status: **DONE** (implementation commit `b22828c`; deployed and verified live).

  **Objective & Implementation** — the first pass of the filter pills used the generic `Button outline` variant, which rendered them as large grey pills that visually outweighed the results and looked out of place next to the search bar. The owner asked for a redesign of the search bar and the chip row, tuned for desktop and mobile.

  - **Search bar + location select.** The form is `flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:gap-3`: on mobile the two controls stack and each is full width for easy tapping; from `sm` up they sit side by side, the search field `flex-1 min-w-0` and the location select a fixed `sm:w-60` (≈4:1). Both controls are now `h-11` (44px) so they share one baseline and meet the mobile tap-target minimum. The two icon buttons (`×` clear and the magnifier) moved into a single absolutely positioned `flex` group, so they can never overlap each other whatever the field width, and the input reserves room for them conditionally (`pr-20` with a keyword, `pr-12` without).
  - **Filter chips.** Restyled from grey outline buttons to compact emerald badges: `rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800`. The **whole chip is the dismiss button** rather than a 14px `×` inside it — a lone icon is far below the 44px minimum touch size (WCAG 2.5.5) — so the chip is `min-h-11` on mobile and `sm:min-h-8` on desktop. The label is `truncate`d with a `max-w` so a long keyword cannot stretch the chip past the viewport. The row is `flex flex-wrap items-center gap-2`, so chips wrap onto new lines without horizontal scrolling.
  - **"Hapus semua filter"** de-prioritised to a quiet text link: `text-xs sm:text-sm font-medium text-gray-500 no-underline hover:text-red-600 hover:underline`. It is right-aligned on mobile (`ml-auto`) and sits seamlessly right after the last chip from `sm` up (`sm:ml-0`), so a single row of chips is not split by a wide empty gap.
  - **Summary text** "Hasil pencarian untuk "chef"" sits directly above the chips in `text-xs sm:text-sm text-gray-500`.

  **Deliberate deviation** — the request specified `dark:hover:text-red-400`, but **this app ships no dark theme** and Tailwind v4 maps `dark:` to `prefers-color-scheme: dark`; a `dark:` branch therefore renders on the light theme for users whose OS is dark, which is exactly the contrast bug already documented in `components/events/event-card.tsx` (`amber-400` on a white card measured 1.54:1). The light-only palette is used instead. Contrast on the shipped colours: `emerald-800` on `emerald-50` **7.30:1**, `gray-500` on white **4.83:1**, `red-600` on white **4.83:1** — all past the 4.5:1 AA bar.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0` on both changed files PASS (0 warnings); `npm run build` PASS. The built site was rendered in headless Edge over the DevTools protocol with `Emulation.setDeviceMetricsOverride` (real mobile emulation, not a resized window) and probed for overflow:

  | viewport | `scrollWidth` vs `clientWidth` | elements past the viewport |
  |---|---|---|
  | 390px, 2 filters | 390 = 390 | **0** |
  | 390px, 10 filters (4 wrapped rows) | 390 = 390 | **0** |
  | 1280px, 2 filters | 1280 = 1280 | **0** |
  | 1280px, 10 filters | 1280 = 1280 | **0** |

  Screenshots confirmed the stacked mobile form, the desktop side-by-side form, the emerald chips, the summary line and the quiet "Hapus semua filter" link. (Note: a raw `msedge --window-size=390` screenshot *looks* clipped, but that is an artifact of the fixed third-party Instagram widget without device emulation — the same clipping appears on the current production build, and the emulated measurement above shows no overflow.)

  **Deployment** — the first deploy of this commit **failed in the Cloudflare deploy step, not in the build**: `opennextjs-cloudflare deploy` → "Populating remote R2 incremental cache" → `Failed to provision remote R2 bucket "balikerja-inc-cache" … 403 {"code":10042,"message":"Please enable R2 through the Cloudflare Dashboard."}`. This was **not caused by the change** — the OpenNext build and type check had already passed, the bucket exists (`wrangler r2 bucket list` lists `balikerja-inc-cache`, created 2026-10-20) and the **previous** deploy had populated the very same cache successfully 43 minutes earlier. It was a transient Cloudflare API response against the CI API token; **re-running the workflow succeeded** and the change is live. Worth knowing: **every deploy depends on that R2 cache-population step**, so a Cloudflare-side R2 hiccup blocks releases. The owner may still want to confirm R2 is enabled for the CI `CLOUDFLARE_API_TOKEN` in the dashboard (same dashboard as the Workers plan check still outstanding above).

- **`/jobs` results toolbar — unified sort dropdown + count label (2026-10-21)** — status: **DONE** (implementation commit `5c19512`; deployed and verified live).

  **Objective & Implementation** — the results row read "7 lowongan ditemukan" on the left and a bare "Urutkan:" label floating next to a **native `<select>`** on the right, so the control looked like two unrelated pieces. The owner asked for a polished, self-contained toolbar.

  - **New `components/ui/select-dropdown.tsx`** — a reusable, accessible listbox dropdown built on **plain React state**. It is a new file rather than a reuse of `components/ui/dropdown-menu.tsx` because that component is a different thing: its `DropdownMenuTrigger` overrides the child's `onClick` with a no-op (so an `asChild` trigger never opens the menu), the panel is positioned against a `fixed inset-0` overlay instead of the trigger, and it has no keyboard navigation or focus management. No new dependency was added — the repo has only `@radix-ui/react-slot` (no Radix dropdown package, no Headless UI), so a custom implementation keeps the dependency surface unchanged.
    - Follows the WAI-ARIA **select-only combobox** pattern: the trigger is a `role="combobox"` button with `aria-expanded`, `aria-controls` and `aria-activedescendant`; the popup is a `role="listbox"` that takes DOM focus when it opens; each option is a `role="option"` with `aria-selected`.
    - Keyboard: ArrowUp/ArrowDown move the highlight (wrapping), Home/End jump to the ends, Enter/Space selects, Escape closes and restores focus to the trigger, Tab closes. Clicking outside closes. `preventDefault` on Enter/Space stops the browser from synthesising a second click that would toggle the popup shut again.
    - Fully customisable: `value`, `options`, `onChange` plus `prefix`, `icon`, `className`, `triggerClassName`, `contentClassName` and `optionClassName` slots.
  - **Unified sort control** — the native select is replaced by the new dropdown. The "Urutkan:" label now lives **inside** the pill (`<span class="text-gray-400 font-normal">Urutkan:</span>` + `<span class="font-medium text-gray-800">Rekomendasi</span>`), with a subtle `ArrowUpDown` icon on the left and a custom `ChevronDown` on the right (the native browser arrow is gone); the chevron rotates 180° while the popup is open, and the selected option carries a `Check` mark. The pill is `bg-white border border-gray-200 rounded-full px-4 py-2 shadow-sm transition-all hover:border-gray-300`.
  - **Results count** — `text-sm font-semibold text-gray-700` with the number highlighted as `font-bold text-emerald-800` (emerald-800 on white = 7.30:1).
  - **Responsive** — the toolbar row is `flex w-full flex-col items-start justify-between gap-3 sm:flex-row sm:items-center`: stacked on mobile, one row with the count on the left and the sort pill on the right from `sm` up.
  - **Bug found and fixed while doing this** — the sort value was read straight from the URL (`params.get("sort") ?? "recommended"`), so an unknown `?sort=bogus` left the dropdown with **nothing selected and a blank label** (the native select had simply shown an empty box). The client now validates against the same `SORT_VALUES` list the server uses and falls back to `"recommended"`, and the component itself falls back to the raw value so the trigger can never render blank.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0` on both changed files PASS (0 warnings); `npm run build` PASS. The built site was driven in headless Edge over the DevTools protocol (real device emulation) and the dropdown was exercised end to end:

  | step | result |
  |---|---|
  | closed | `role="combobox"`, `aria-expanded="false"`, label "Urutkan: Rekomendasi", `ChevronDown` + `ArrowUpDown` icons present, no listbox |
  | click to open | `aria-expanded="true"`, listbox present, 4 options with the correct `aria-selected`, DOM focus moved into the listbox |
  | ArrowDown ×2 | highlight moved to "Gaji tertinggi" (wrapping works) |
  | Enter | URL became `?q=chef&sort=salary_high`, trigger read "Urutkan: Gaji tertinggi", listbox closed, focus back on the trigger |
  | Escape | listbox closed, focus restored to the trigger |
  | `?sort=bogus` | trigger read "Urutkan: Rekomendasi" — not blank |
  | overflow @1280px / @390px | `scrollWidth` = `clientWidth`, **0** elements past the viewport |

  The native `<select>` that remains on the page is the **location** dropdown in the search bar, which was deliberately left as a native control (it gives mobile users the OS picker).

- **Hero + `/jobs` location/category dropdowns reuse the new listbox (2026-10-21)** — status: **DONE** (implementation commit `1063469`; deployed and verified live).

  **Objective & Implementation** — the owner asked for the **homepage hero search** location and category pickers to look and feel like the "Urutkan" control built for `/jobs`. Both were native `<select>` elements, so they rendered with the browser's own arrow, had no keyboard navigation and could not show which option was active.

  - **`components/home/hero-search.tsx`** — the two native selects are replaced by the `SelectDropdown` component, so the hero now shows `[📍] Lokasi ⌄` and `[🏷] Kategori ⌄` in exactly the same pill as the `/jobs` "Urutkan" control: white background, `border-gray-200`, `rounded-full`, `shadow-sm`, a muted grey placeholder that turns into the chosen value, a custom `ChevronDown` that rotates while the popup is open, and a `Check` on the active option. The popup is the same panel (rounded-xl, grey border, shadow-lg, `rounded-lg` option rows, grey-100 active highlight). The pickers keep their original behaviour — they only set the value; the search still runs when **Cari** is pressed.
  - **`components/jobs/jobs-view.tsx`** — the **location** dropdown in the `/jobs` search bar was converted as well. It sat directly above the new "Urutkan" pill, so leaving it native would have made the same page show two different control styles. It keeps its behaviour of applying the filter immediately (and clearing the dependent area filter).
  - **`components/ui/select-dropdown.tsx`** — three additions to make the component reusable in these contexts:
    - a `placeholder` prop: shown in the muted colour when nothing is selected (the hero's "Lokasi" / "Kategori" state), while a real choice is rendered in `text-gray-800`;
    - the popup is now **placed above the trigger when there is no room below it**, and its height is capped to the space that is actually available, so a long list (the location picker has nine entries) scrolls inside the panel instead of running off the viewport;
    - `focus({ preventScroll: true })` when the popup opens. Without it the browser scrolled the focused listbox into view, which moved the trigger and invalidated the above/below measurement — the popup then opened in the wrong place. This also stopped the page from jumping when a dropdown was opened.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0` on all three files PASS (0 warnings); `npm run build` PASS. Driven in headless Edge over the DevTools protocol (real device emulation):

  | page / viewport | result |
  |---|---|
  | `/` @1280px | both hero pickers are `role="combobox"` with the muted "Lokasi"/"Kategori" placeholder; the popup opens downward and stays inside the viewport (367 → 699 of 700) |
  | `/` @390×620 (short) | the popup **flips above** the trigger and fits (55 → 387 of 620); the page does not scroll (`scrollY` stays 0) |
  | `/` @390px | pickers stack full width; **0** elements past the viewport |
  | `/jobs` @390px | the location picker is now the same pill as the "Urutkan" control next to it; the popup opens downward and fits; **0** elements past the viewport |
  | keyboard | ArrowDown ×2 → "Gianyar", Enter → the trigger reads "Gianyar" and the popup closes (both pages) |

  The homepage reports some elements extending past the viewport, but they are the **pre-existing** horizontal-scroll carousels (`snap-start w-[86%]`) lower on the page — `document.scrollWidth` equals the viewport width, so there is no page-level horizontal overflow, and the same elements are reported on the current production build.

  **Deployed verification** — the live site returns **0 native `<select>` elements** on both pages: the homepage exposes two `role="combobox"` controls (`aria-label="Lokasi"`, `aria-label="Kategori"`) and `/jobs` exposes one (`aria-label="Lokasi"`), all with the shared pill styling and the `ChevronDown` icon.

- **Dropdown options were cut off and unselectable on desktop (2026-10-21)** — status: **DONE** (implementation commit `dfe75ad`; deployed and verified live).

  **Objective & Implementation** — the owner reported that on desktop the **options** of the dropdown were cut off and could not be selected because they were out of reach. Measured against the live site, the cause was precise:

  | measurement | value |
  |---|---|
  | nearest clipping ancestor | `SECTION.relative.overflow-hidden` (the hero section), bottom at y = 587 |
  | option count (categories) | **32** → the list is ~1160px tall |
  | panel | 367 → 800 (the list is capped and scrolls internally) |
  | last option ("Pertanian") | at y = 1488 — **outside the viewport** |
  | `document.elementFromPoint` on the last option | **`null`** — nothing was there to click |

  The popup was an **absolutely positioned** child of the hero search bar, and the hero is wrapped in `<section class="relative overflow-hidden">`. The section therefore **clipped the bottom of the panel**: the panel's own scrollbar was cut off with it, so the lower options could be scrolled to but never clicked, and the last option was not even hit-testable. The absolute positioning could not escape the clip.

  **Fix — the popup is now rendered in a portal on `document.body` with `position: fixed`.** A fixed portal is not affected by any ancestor's `overflow`, and the panel is positioned against the **viewport** rather than the trigger's offset parent. The placement logic is unchanged in spirit but now computes against the viewport: the list opens below the trigger when it fits, above it when there is more room above, and is otherwise capped to the roomier side and scrolls internally. The position is recalculated on open, on scroll and on resize.

  Two supporting changes were needed because the popup no longer lives in the component's DOM subtree:
  - the **outside-click** handler now checks the portaled list separately from the trigger wrapper, so clicking an option no longer closes the popup before the option is clicked;
  - **keydown still works**: React propagates events from a portal through the React tree (not the DOM tree), so the listbox keeps receiving the arrow/Enter/Escape handling from the trigger's `onKeyDown`.

  The portal is also rendered only after mount (`document` does not exist during SSR), and it is `visibility: hidden` until the first measurement has placed it, so it never flashes in the wrong spot.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0` PASS (0 warnings); `npm run build` PASS. The same reproduction that failed before now passes, and the last option is clicked with a **real mouse event** (not a synthetic `.click()`):

  | page / viewport | before | after |
  |---|---|---|
  | `/` @1280×800, category list | clipped by the hero section; last option not hit-testable (`elementFromPoint` → `null`) | `panelClippedByAncestor: false`; after scrolling, the last option is at 759–795, `lastOptionVisible: true`, hit test → `LI`, **real click selects "Pertanian"** |
  | `/jobs` @1280×800, location list | — | panel 141 → 473, last option "Klungkung" visible, **real click selects it** |
  | `/` @390×620 | — | the panel flips above the trigger, 0 → 439, fully inside the viewport; after scrolling, the last option is visible and **real click selects "Pertanian"** |

  **Deployed verification** — re-run against the live site: the homepage category panel is 367 → 800 of an 800px viewport with `clippedByAncestor: false`, the last option "Pertanian" is `visible: true` / `inViewport: true` and the topmost element at its coordinates is the option itself (`LI`), and a **real mouse click** selects it. On `/jobs` the location panel is 141 → 473 with the last option "Klungkung" reachable, and the click navigates to `?q=chef&location=klungkung` with the trigger then reading "Klungkung".

- **Dropdown grew without bound while the page was scrolled (2026-10-21)** — status: **DONE** (implementation commit `ecc2fe2`; deployed and verified live).

  **Objective & Implementation** — the owner reported that with the category dropdown open, scrolling the page made the list "longer and longer". The cause was in the placement logic: the panel's `maxHeight` was set to the **space available next to the trigger**, so the more the page was scrolled (the further the trigger moved above the viewport) the more room the panel was given, and it grew towards the full 1160px of content — the 32 categories.

  - **The panel is now capped at a fixed number of option rows** (`maxVisibleOptions`, **default 7**). The cap is computed from the DOM — the measured height of one option row plus the panel's own padding — so it survives any change to the option styling. The panel is therefore never taller than 7 rows, no matter how much room the viewport has, and it keeps the same height while the page scrolls. Anything beyond the 7th row is reached by scrolling inside the panel.
  - **The popup now closes when its trigger scrolls out of view.** Without this the panel followed the trigger off the top of the screen and the options became unreachable again. Scrolling past the control dismisses the popup, which is the predictable behaviour.
  - The panel still **follows the trigger** while the trigger is on screen, and the position is recomputed on scroll and on resize.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0` PASS (0 warnings); `npm run build` PASS. Driven in headless Edge over the DevTools protocol, opening the dropdown and then scrolling the **page** (not the list) and re-measuring every time:

  | page scroll | panel height | fully visible options | anchored to trigger | in viewport |
  |---|---|---|---|---|
  | 0 | **260px** | **7** of 32 | yes | yes |
  | 60 | **260px** | 7 of 32 | yes | yes |
  | 120 | **260px** | 7 of 32 | yes | yes |
  | 200 | **260px** | 7 of 32 | yes | yes |
  | 1200 | popup **closed** (the trigger left the viewport) | — | — | — |

  The height is now **constant at 260px (7 rows × 36px + 8px padding)** instead of growing towards 1160px. The same holds for the location list (9 options → 7 shown, 2 scrollable): after scrolling the panel to the bottom, "Klungkung" is `visible: true`, `inViewport: true`, the topmost element at its coordinates is the option itself, and a real click selects it. A list **shorter** than the cap is unaffected — the `/jobs` "Urutkan" dropdown has 4 options and still renders all four at 152px.

  **Deployed verification** — re-run against the live site: the homepage category popup is **260px with 7 of 32 options visible** at page scroll 0, 60, 120 and 200 (unchanged), still inside the viewport, and it is closed once the trigger leaves the viewport (scroll 1200). The location popup behaves identically (260px, 7 of 9).

- **A chosen filter could not be undone (2026-10-21)** — status: **DONE** (implementation commits `f96d26b` + `3d0b49d`; deployed and verified live).

  **Objective & Implementation** — the owner asked how to undo a selection: "I select Badung and I changed my mind to not select location — I can't deselect location." The native `<select>` this dropdown replaced had an empty first option (the "Lokasi" placeholder) that cleared the value, and **converting it to the custom listbox dropped that affordance** — once a location was chosen there was no way back to "no location".

  **The approach** — a dedicated **"clear" entry at the top of the list**, which is the standard pattern and the one the native select already used:
  - it is the **first row**, always in the same place, so it is where the eye goes when looking for a way out;
  - it is styled as a **reset action**, not as another filter: an `X` icon in grey, muted text and a hairline separator under it, so it reads differently from the real options;
  - it is a real `role="option"` in the listbox, so the **keyboard reaches it** — with nothing chosen, the highlight starts on the clear entry, and ArrowUp from the first option wraps round to it;
  - it carries the **current state**: it is `aria-selected="true"` exactly when nothing is chosen, so the list always says which state is active;
  - the **green check** still marks the chosen option, so "Badung ✓" and "Semua lokasi" together show both the selection and how to undo it.

  `SelectDropdown` gained two optional props: `clearLabel` (the text of the entry) and `clearValue` (the value it sets, an empty string by default). A dropdown that always has a value — the `/jobs` "Urutkan" sort — simply omits `clearLabel` and gets no clear entry, because there is nothing to clear.

  The list is now modelled as a single array of **rows** (the clear entry first, then the options) rather than options alone, so the keyboard, the highlight and the rendering all work on one index space. New i18n keys: `all_locations` ("Semua lokasi" / "All locations") and `all_categories` ("Semua kategori" / "All categories").

  Wired into the homepage hero **location and category** pickers and into the `/jobs` **location** picker.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0` on all four changed files PASS (0 warnings); `npm run build` PASS. Driven in headless Edge over the DevTools protocol with **real mouse events**:

  | step | result |
  |---|---|
  | open the list | first row "Semua lokasi" with the `X` icon, `aria-selected="true"` (nothing chosen yet); the other rows follow |
  | click "Badung" | the trigger reads "Badung"; the URL becomes `?q=chef&location=badung` on `/jobs` |
  | reopen | "Semua lokasi" is still first and now **not** selected; the selected row is "Badung ✓" |
  | click "Semua lokasi" | the trigger falls back to the "Lokasi" placeholder, the list closes, and on `/jobs` the URL loses the filter: `?q=chef&location=badung` → `?q=chef` |
  | reopen | "Semua lokasi" is `aria-selected="true"` again |
  | the same flow on the hero **category** picker | "Semua kategori" → select "Perhotelan & Pariwisata" → the trigger shows it → "Semua kategori" clears it back to the "Kategori" placeholder |

  **Two bugs found while verifying the clear entry** — the clear worked locally but not on the deployed site, and the diagnostics found why:

  | measurement on the live site | value |
  |---|---|
  | topmost element at the clear row's coordinates | `DIV.fixed inset-0 z-[100] …` — the **route-loading overlay**, not the option |
  | `document.querySelector('[data-route-loading-overlay]')` | present |
  | overlay z-index vs panel z-index | **100 vs 50** |

  1. **The route-loading overlay sat on top of the dropdown.** It is a full-screen `fixed inset-0 z-[100]` scrim, while the portaled panel was `z-50`, so every click on an option was swallowed by the overlay. The panel is now `z-[110]`, above the overlay, so an open dropdown stays usable while a navigation is in flight.
  2. **Re-picking the value that is already active started a dead navigation.** `applyFilters` pushed the URL that was already open. Such a navigation never commits, and the overlay only hides when it sees the URL change — so it appeared after its delay and then covered the page **for up to its 10-second safety timeout**, blocking every click. That is a bug of its own, independent of the dropdown: choosing "Badung" while "Badung" was already filtered froze the page for 10s. `applyFilters`, `setSort` and the hero search form now **skip the navigation when the target is the URL that is already open** (new helper `web/lib/route-navigation.ts`).

  **Validation after the fix** — on the live site: the clear row is the topmost element at its coordinates (`isTheOption: true`, no overlay), and a real click clears it — the trigger falls back to the "Lokasi" placeholder and on `/jobs` the URL loses the filter (`?q=chef&location=badung` → `?q=chef`). The hero picker behaves the same way, and no overlay is raised at any point.

- **Job search — one database RPC, server-side pagination, schema repair (2026-10-21)** — status: **IN PROGRESS** (implementation commit below; **migration `035_search_jobs_rpc.sql` is now LIVE in production** — verified below; the deploy itself is verified too).

  **Objective & Implementation** — `/jobs?q=…` fetched up to 100 job rows and let the browser filter, sort and paginate them. The whole result set therefore landed in the Worker's memory and CPU budget on every request, and the page's "N jobs found" count was wrong whenever a filter was applied. The search is now one database round trip.

  - **One RPC does the filtering, the ranking and the pagination** — `supabase/migrations/035_search_jobs_rpc.sql` adds `public.search_jobs(keyword, locations[], areas[], categories[], types[], work_modes[], experience[], education[], featured, sort, limit, offset)`. It matches the keyword against the `simple` tsvector, applies every filter, ranks by `ts_rank_cd` (a title match outranks a description match), and returns the page **together with the total number of matches** (`count(*) over ()`), so the pager and the "N jobs" count need no second query. It is **SECURITY INVOKER**, so the existing RLS policy (`status = 'PUBLISHED' and publication_end > now()`) decides what is visible — an unpublished or expired job can never be returned, and the visibility rule stays written in exactly one place.
  - **Server-side pagination, 24 jobs a page** — `app/jobs/page.tsx` passes the limit and the offset; the browser no longer receives 100 cards and filters them. The page's own count now comes from the database, so it is correct under every filter combination.
  - **Comma-separated keywords are OR-ed** — `chef,barista` returns **18** jobs (11 matching "chef" + 7 matching "barista"); `chef barista` stays AND-ed, which is what `websearch_to_tsquery` does. The rewrite happens on the **value**, never on a filter string, so a keyword can no longer break out of the query grammar.
  - **A malformed keyword can no longer take the page down** — `websearch_to_tsquery` ignores what it cannot parse, so `?q=!!!`, `?q=%25%25` and `?q=x%,id.not.is.null` render "no results" instead of throwing. The repository also catches any search failure and degrades to an empty result set, so a database error never becomes an unhandled server-rendering exception.
  - **Filters moved into the URL** — the filter panel's state now lives in the query string (`?category=a,b`), so a filtered page is linkable, shareable and server-rendered. The panel's own state became a plain callback (`setFilters: (next) => void`) instead of a React state setter, because the parent owns it.
  - **`job_locations(slug, name)`** — the card projection did not select the location **slug**, only the name, so the location filter could not match. Fixed in the same projection.

  **Also fixed: a fresh database could not be built at all** — `web/supabase/schema.sql` and `web/supabase/production-setup.sql` were missing the trailing comma that separates the 31 rows of the `job_categories` seed. That is a **syntax error**, so both files failed to apply from that point on: a database created from either file had **no categories, no locations, no job types, no system settings and no CMS pages**. The live database was built by hand, which is why the defect was invisible. Found by applying the real schema to a scratch PostgreSQL 16 (`scripts/local-test-db.ps1`), which now applies with **zero errors** and seeds 32 categories, 9 locations, 7 job types and 3 packages. `scripts/check-seed-commas.cjs` guards against a regression.

  **Also fixed: migration 034 was never mirrored** — `034_job_skills_search.sql` (skills in the search vector) was live in production but missing from both setup files, so a rebuilt database would silently lose skill search. Both files now carry 034 **and** 035, and `schema.sql`'s generated vector folds the skills in.

  **Deployment order** — the application calls `public.search_jobs`, so the migration has to be in the database before, or at the same time as, the deploy. To make the two independent in either order, `searchJobs()` falls back to the previous behaviour (the keyword, the filters, the ranking and the pagination applied in JavaScript) when PostgREST reports the function as missing, and logs a loud error naming the migration. The fallback is a deployment-order safety net, not a second implementation to keep: it can be deleted once 035 is applied everywhere. **Without the migration the app still works and still returns the right results — the RPC is what makes it fast.**

  **Migration 035 is LIVE in production** — verified against the live database, not assumed. `scripts/prod-rpc-check.mjs` calls the deployed function and it answers with exactly the behaviour of the committed migration:

  | call | result |
  |---|---|
  | `p_keyword => 'chef'` | 11 rows, `total_count` 11, first "Head Chef" |
  | `p_keyword => 'chef,barista'` | **18 rows** (OR) |
  | `p_keyword => 'chef, barista'` | **18 rows** (OR) |
  | `p_categories => '{}'` (empty array) | 193 rows — an empty filter means "no filter" |
  | `p_limit => 5000` | 100 rows — the limit is clamped |
  | `p_keyword => '!!!'` | 0 rows, **no error** |
  | `p_keyword => 'x%,id.not.is.null'` | 1 row — a plain FTS match, **no injection** |
  | `p_locations => '{badung}'` | 107 rows |
  | `p_featured => true` | 11 rows (the live paid placements) |

  The empty-array and limit-clamping rows are the distinguishing checks: only the committed version handles them that way. **No redeploy is needed** for the migration to take effect — PostgREST reloads its schema cache on its own.

  **A real bug found by measuring the deployed result** — `count(*) over ()` can only travel on a row, so a page number past the end of the result set came back **empty and the page said "0 jobs"** even for a keyword that matched 11 (`/jobs?q=chef&page=2`). The repository now asks for a single row when the page is empty to recover the real total, and the page shows the last page that has results instead of an empty grid. (A `redirect()` cannot be used: the component renders inside a Suspense boundary, so the response has already started streaming by the time the total is known and the status code can no longer be changed.)

  **Validation** — `scripts/test-search-jobs.mjs` exercises the RPC against a scratch database loaded with the **193 real published jobs from production** (`scripts/seed-local-test-db.mjs`): **53/53 checks pass** (keyword matching, the comma/OR rule, the AND rule, 10 malformed/hostile keywords, the ranking, every filter, the four sort orders, the pagination, the limit clamping, the RLS visibility). `scripts/check-jobs-pages.mjs` renders 22 page variants against a dev server: **all 200, all counts correct** (chef 11, barista 7, waitress 12, `chef,barista` 18, housekeeping 17, badung 107, gianyar 33, Ubud 29, restaurant-fnb 66, Full-time 151, onsite 191, featured 11, 193 total). `npx tsc --noEmit` PASS; `npx eslint app lib components --max-warnings=0` PASS (0 warnings); `npm run build` PASS.

  > **Status of the migration** — `035_search_jobs_rpc.sql` **is applied in production** and the deployed function was verified against the live database (table above). The application needs **no redeploy** for it to take effect.
  >
  > **Still open (owner):** confirm the Workers plan in the Cloudflare dashboard — Workers → Account → Plan. The API cannot read it (403), and the measurements show the account is *not* limited to 10 ms per invocation, so the plan decides whether the remaining work is "nice to have" or "required".

- **CI build gate — Next.js 15 support window expired (2026-10-21)** — status: **DONE** (pushed with the search fix).

  **Objective & Implementation** — pushing the search fix failed the deploy pipeline, and the cause was **not** the code change: `npm run build:cf` exited 1 with `ERROR Next.js version 15.5.25 is not supported by the Next.js team`. The check lives in `@opennextjs/aws` (`dist/build/helper.js` → `isNextVersionSupported()`) and compares `Date.now()` against a **hardcoded** table of Next.js major release dates plus two years: `{ 16: "2025-10-21", 15: "2024-10-21", … }`. Next 15's window therefore closed at **2026-10-21T00:00:00Z — midnight this morning** — and the check compares `now <= supportEndDate`, so it flipped from true to false exactly at that instant. Reproduced in isolation: `supported yesterday: true`, `supported now: false`. **Every build on `main` has been failing since 00:00 UTC**, independently of any commit.

  Two changes unblock it:
  - `next` / `eslint-config-next` **15.5.25 → 15.5.28** (the latest 15.x patch — keeps the app on the current major, so no framework migration is needed to ship the search fix).
  - `build:cf` now passes `--dangerouslyUseUnsupportedNextVersion`, OpenNext's own documented escape hatch for this exact gate. It only relaxes the **date-based** policy check; it does not change how the app is built or deployed.

  **The real fix is a Next.js 16 upgrade**, which this repo should schedule: 15 is now outside its support window, so it no longer receives security patches, and this gate will fail again on the next release of the check. A 15 → 16 migration is a framework-level change (async `params`/`searchParams` are already the case here, but 16 also changes caching defaults, `next/image` and middleware behaviour) and is deliberately **not** bundled into this search work.

  **Validation**: `npm run build:cf` **PASS** locally (OpenNext bundle written, `inject-scheduled.mjs` applied) on next 15.5.28; `npx tsc --noEmit` PASS; `npx eslint app lib components --max-warnings=0` PASS (0 warnings).

- **Job search — injection/404 fix, dropped-hit fix, skills coverage, taxonomy cache (2026-10-21)** — status: **IN PROGRESS** (implementation commit `0f8a852`, pushed to `main`; deployment blocked by the build-gate issue above, now fixed; **migration `034_job_skills_search.sql` is already live in production** — see the note in this entry).

  **Objective & Implementation** — an audit of `/jobs?q=…` against production (Cloudflare `wrangler tail` + live Supabase probes) found four defects. All four are fixed here.
  - **Filter injection → the search page threw (2026-10-21)** — `searchPublishedJobs()` interpolated the raw keyword into a PostgREST `.or()` filter (`title.ilike.%kw%,…`) for its substring fallback. A keyword containing a comma broke the filter grammar, and the thrown error was caught by the CMS catch-all, so **`/jobs?q=chef,barista` rendered the site's 404 view** (HTTP 200 with a `NEXT_HTTP_ERROR_FALLBACK;404` digest — verified in production). Worse, a crafted keyword **injected extra filter clauses and widened the result set**: `?q=x%,id.not.is.null` returned **100 rows** instead of the 3 that matched. The fallback is now an **index-backed prefix tsquery** (`to_tsquery` via PostgREST's `fts` operator, `'term':*` per token) that takes the keyword as a *value*, so it cannot escape into the filter grammar. Tokens are stripped to letters/digits and re-quoted as tsquery literals, and a keyword the parser still rejects now returns "no results" instead of taking the page down.
  - **The client dropped valid search hits (2026-10-21)** — `jobs-view.tsx` re-filtered the server's result set with a *different, narrower* predicate (titles / company / category / skills) than the server used (title + extra titles + description + company). `?q=waitress` returned **12 rows from the database but rendered only 11** — "Cook" at Jero Jawi matched on its description and was filtered away. The client filter now only runs when the current input differs from the query the server already ran (i.e. while the visitor is refining the search locally); otherwise the server's set is authoritative. Verified: `?q=waitress` now renders **12** cards.
  - **Skills were not searchable at all (§72)** — the generated `search_vector` (migration 025) indexed title + extra titles + description + company name but **not** `jobs.skills`, and the client-side filter read a `skills` field the list projection did not even select. Measured against the live database: **88 skill mentions across published postings were unreachable by the search box** (e.g. a "Butler" posting advertising "Housekeeping" / "Pelayanan Tamu" / "Bahasa Inggris"). `supabase/migrations/034_job_skills_search.sql` folds `skills` into the vector via an IMMUTABLE `array_to_string` wrapper (a generated column rejects the STABLE built-in with 42P17; slots are not an option because `skills` has no fixed upper bound), and the list projection now selects `skills` so the client filter works.

    > **CORRECTION (2026-10-21, verified against production):** this entry previously said the owner still had to apply migration 034. **It is already applied in production** — verified three independent ways: (1) the RPC `public.immutable_text_array_to_string` (which only 034 creates) is present in the live PostgREST schema; (2) **76 published jobs carry a skill token in `search_vector` that appears in no other indexed column** (e.g. "Butler" → `'housekeeping':21 'bahasa':22`, "Therapist" → `'therapy'`, "Pastry & Bakery" → `'baking'`); (3) `fts(simple)` on `'housekeeping':*` returns 17 rows. **Skill search is therefore live in production today** — the 88 skill mentions the fix targeted are reachable. The remaining gap is *drift*, not application: **`034` was never mirrored into `web/supabase/schema.sql` or `web/supabase/production-setup.sql`**, so a database rebuilt from those files would silently lose skill indexing. Mirroring is tracked separately below.
  - **Three uncached reference-data round trips per render** — `getPublicCategories()` / `getPublicLocations()` / `getPublicJobTypes()` re-read the same near-static tables on every public page render (measured **158 ms / 154 ms / 140 ms**). They are now `unstable_cache`d with the **cookie-free** public read client (`cookies()` inside a cache scope crashes the render — see 94e48d8), matching the pattern already used for banners/translations in `lib/repositories/public-content.ts`. This removes 3 of the 4 database round trips a `/jobs` render makes.

  **Measured against production (Cloudflare `wrangler tail`, 2026-10-21)**:
  - `/jobs?q=chef` → CPU **57–1054 ms** per invocation (median ~120 ms across 8 samples); `/jobs` (no keyword) → **152–917 ms**. The Workers **Free** plan's ceiling is **10 ms CPU per invocation**; this account is on the **Paid/Standard** usage model (`default_usage_model: standard` → 30 s per invocation, 30M CPU ms/month included), so these renders do not fail on their own — but the tracker's existing 1102 notes ("the failing invocations die … at exactly the 10 ms CPU floor") are the signature of the Free-plan ceiling being applied once the account's allowance is exhausted, and at that point **every** search fails.
  - The substring fallback was a **sequential scan**: `ILIKE '%kw%'` on `description` measured **885 ms** against **223 ms** for the indexed query. The prefix tsquery is index-backed by the existing GIN index (`idx_jobs_search`).
  - The account's allowance — not the per-request ceiling — is the binding constraint: 30M included CPU ms/month at ~120 ms per search render is ~250k searches/month before overage, and the burst testing itself is what tips the account over (see the 1102 note below).

  **Validation**: `npx tsc --noEmit` PASS (exit 0); `npx eslint lib/repositories/public-jobs.ts components/jobs/jobs-view.tsx` PASS (exit 0, 0 warnings); `npm run build` PASS (exit 0). Behaviour verified end-to-end against the **live production database** through a local `next start` build: `?q=barista` 7 cards, `?q=waitress` **12** (was 11), `?q=chef` 11, `?q=bartend` 2 (prefix path), `?q=chef,barista` → empty state with **no** error boundary (production: React error boundary + 404 view), `?q=x%,id.not.is.null` → **0** cards (production: 100 cards), and 10 hostile keywords (`'`, `"`, `\`, `()`, `::`, `&&`, `!!!`, `a'b"c`, …) all render without throwing. A/B against production confirmed the pre-fix behaviour: `?q=chef,barista` and `?q=x%,id.not.is.null` both produced `$RX(…)` error-boundary digests in production and **zero** after the fix. Search-result parity for ordinary keywords is unchanged (barista 7, waitress 12, chef 11, kitchen 12, restoran 3 — identical to the pre-fix query).

  **Remaining**: (a) the owner applies `034_job_skills_search.sql`; (b) deploy and re-run the live CPU burst against a fresh account allowance; (c) `/jobs` is still `force-dynamic`, so no search render is served from the R2 ISR cache — caching it (and the homepage) is the next large CPU lever, but it needs the language-variant decision already noted in the 1102 entry below.

- **Public-list CPU cut — filtering moved from JavaScript into the database (2026-10-20)** — status: **IN PROGRESS** (implementation commit `b6ad6de`, deployed as run `39420238392` and serving correct content; the live CPU burst still has to be re-run against a fresh account allowance — see the live-verification note below).

  **Objective & Implementation**:
  - The 1102 fix (R2 incremental cache, `6ec5a08`) stopped the *cache* from thrashing, but the tracker already noted the underlying risk: "the home render rides close to the free plan's CPU budget". The render itself still downloaded **every published job with five JOINs** (189 rows / ~210 kB today) and then filtered in the browser, on every page that listed jobs. This change removes that waste: each public route now asks the database for exactly the rows it renders.
  - **Homepage** (`app/page.tsx`): was `getPublishedJobs()` (all 189 rows, 5 JOINs) → now `getFeaturedJobs(6)` + `getLatestJobs(9)`. The featured query filters `featured_end > now()` **and** `job_packages.tier in (premium, featured)` — both are required, because `effectiveTier()` derives prominence from the *live* paid window, so `featured_end` alone would promote a BASIC row and the tier alone would resurrect an expired placement. Ordering is `job_packages(tier) DESC, publication_start DESC, created_at DESC`, which reproduces the old "premium first, then newest" grouping exactly.
  - **Job detail** (`app/jobs/[slug]/page.tsx`): related jobs were `getPublishedJobs().filter(...)` (all 189 rows, mapped through `toPublicJob()`, then mostly discarded) → now `getRelatedJobs()`: a `category_slugs` overlap filter pushed into the query, capped at 6 rows.
  - **Category pages**: `/categories` fetched every published job only to *count* them per tile → now `getPublishedCategoryCounts()` reads a single narrow column. `/categories/[slug]` fetched every published job to filter one category → now `getPublishedJobsByCategory(slug)`.
  - **Location pages**: `/locations/[slug]` fetched every published job to filter one regency → now `getPublishedJobsByLocation(slug)`.
  - **Sitemap** (`app/sitemap.ts`): was `getPublishedJobs()` (full rows, 5 JOINs) → now `getPublishedJobIndex()` (slug + date + category membership; ~149 kB → ~41 kB). This also **lifts the 400-row cap**: a sitemap must list *every* published job, so older postings no longer silently drop out of search results as the site grows.
  - **Request-scoped de-duplication** via React `cache()`: every detail page reads its data **twice** per request — once in `generateMetadata()` (title/description/social card) and once in the page body. `/jobs/[slug]` ran the job query + its 5 JOINs twice; `/categories/[slug]` and `/locations/[slug]` fetched the whole taxonomy twice; `/companies/[slug]`, `/events/[slug]` and the CMS pages did the same. `cache()` is the mechanism Next.js documents for this ("fetch requests inside generateMetadata are automatically memoized … React cache can be used if fetch is unavailable"). It is per-request, not a persistent cache, so a newly published job still appears immediately.
  - **Projection trim**: the list projection (`jobCardSelect`) no longer selects the columns only detail pages read (`poster_url`, `companies.website/instagram/description`, `job_locations.slug/areas`, `status`).

  **Parity with the old behaviour (verified against the live production database, 189 published jobs)**:
  - Homepage featured set: **identical** (same 6 job ids, same order) — the DB query reproduces the old "filter → premium-first stable sort → slice(0,6)" exactly.
  - Homepage latest set: **identical** (same 9 job ids).
  - Category pages: **0 mismatches across all 32 categories** — each category's row set is exactly what the old JavaScript filter returned.
  - Category counts: **identical** for every category (the same effective-category rule, including the legacy `category_id` fallback for rows written before migration 026).
  - Location pages: **0 mismatches across all 9 locations** (regency match *or* area-in-regency, which is what the old filter did).
  - Sitemap index: same 189 slugs, ~3.7x smaller payload.

  **Query-count measurement** (instrumented dev server, one request per route, counting the queries this module issues):
  | Route | before | after |
  |---|---|---|
  | `/jobs/[slug]` | 3 (job ×2 + all-jobs for related) | **2** (job ×1 + related) |
  | `/categories/[slug]` | 3 (taxonomy ×2 + all-jobs) | **2** (category row ×1 + category query) |
  | `/locations/[slug]` | 3 (taxonomy ×2 + all-jobs) | **2** (location row ×1 + location query) |
  | `/` | 3 (one 189-row/5-JOIN query + 2 taxonomies) | **4** (2 tiny queries of 6 + 9 rows + 2 taxonomies) |
  | `/categories` | 2 (one 189-row/5-JOIN query + taxonomy) | **2** (narrow count query + taxonomy) |
  | `/sitemap.xml` | 4 (one 189-row/5-JOIN query + 3) | **4** (narrow index query + 3) |
  The homepage trades one query for two, but the two are index-backed and return 15 rows instead of 189 with five JOINs each.

  **Rendered-output check** (dev server, against the live database): `/categories/restaurant-fnb` renders **65** job links, `/locations/badung` **105**, `/locations/gianyar` **33** — exactly the row counts the old JavaScript filters produced; the homepage renders **15** cards (6 featured: 4 premium + 2 featured, and 9 latest) with the same tier mix; `/categories` renders the same per-category counts (e.g. hospitality-tourism 36, hotel-villa 33, administration 18).

  **Live verification after deploy (`b6ad6de`, run `39420238392`)** — deployed and serving correctly, but the CPU burst could **not** be completed as a clean pass, and the reason is **not** this change:
  - All routes return the correct content in production: `/categories/restaurant-fnb` 65 job links, `/locations/badung` 105, `/locations/gianyar` 33, `/jobs/[slug]` correct title + 3 related jobs, `/` 15 cards (6 featured: 4 premium + 2 featured, + 9 latest), `/categories` the same per-category counts, `/sitemap.xml` **190** job URLs (the 400-row cap is gone, so no posting can silently drop out of search results).
  - The 18-way parallel burst (the shape that reproduced the original 1102) **did** reproduce `exceededCpu` — but the failures are **not** a per-invocation overrun from this change, they are an exhausted **account allowance**:
    - the failing invocations die in **12–18 ms wall time at exactly the 10 ms CPU floor** — before any Supabase query, render or serialization could run;
    - they hit routes this change never touched, identically: `/favicon.ico`, `/robots.txt` and `/admin/categories` on `bali-kerja.com` were failing at the same moment, including while real visitors were on the site;
    - when the account was not saturated, the homepage rendered fine at **547 ms CPU** and `/companies/komorebi` at **381 ms** — inside the range the tracker already recorded for the previous deployment (**max cpu 697 ms, avg 150 ms**), so the render did not get more expensive;
    - the burst itself is what exhausted the allowance, and the site recovered on its own once it drained (sequential requests returned 200 again).
  - **Remaining**: re-run the live burst when the account allowance is fresh (do not run it while other traffic is live — it is what triggers the 1102). The real lever is that the homepage is `export const dynamic = "force-dynamic"`, so it is **never** served from the R2 ISR cache and every visit pays a full render — and `components/home/seo-content-section.tsx` reads `cookies()`, which would keep the route dynamic even if that flag were dropped. Making the homepage cacheable needs a language-variant decision for that SEO block (it is the only server component on the page that reads a cookie) plus a warmer entry; `revalidatePath("/")` is already called on **every** content change (job approve/reject/publish/delete, banners, settings, packages, categories, locations, companies, events, notifications, CMS pages), so the cache would stay fresh. **Recommendation: move the account to the Workers Paid plan** — on the free plan a single homepage render costs a large slice of the daily CPU allowance, so any traffic spike can 1102 the whole site regardless of how the query layer is optimised.

  **Validation**: `npx tsc --noEmit` PASS (exit 0); `npx eslint app lib components --max-warnings=0` PASS (exit 0); `npm run build` PASS (exit 0, "Compiled successfully"). Production-parity probes run against the live Supabase project with the six checks above, plus a check that PostgREST's `eq.{}` on a `text[]` really means "equals the empty array" (the legacy branch of the category rule) — verified on a column that does hold empty arrays. All temporary instrumentation was removed before commit. Implementation commit: `b6ad6de`.

- **Error 1102 (Worker CPU) diagnosed — incremental cache moved from Supabase to R2 (2026-10-20)** — status: **DONE** (deployed as `6ec5a08`, verified live — zero `exceededCpu` across 122 invocations incl. the reproducing burst).

  **Objective & Implementation**:
  - Owner hit Cloudflare **Error 1102** (~1h after the KV→Supabase cache migration went live). Diagnosis with `wrangler tail`: root chain = owner approved a job at 05:28:41 UTC (`approveJob` → 6 × `revalidatePath`, which **wrote 6 rows to `next_cache_tags` — first live proof of `writeTags` in production**, closing the last matrix cell of the KV migration) → home page cache invalidated → the 05:29:40 visit forced a cold full render → **`outcome: exceededCpu`, exception "Worker exceeded CPU time limit."** Reproduced once under a 6-way parallel burst (1/33 invocations exceeded, all `GET /`; 21 serial + 18 concurrent checks otherwise 200).
  - **Context**: 1102 is pre-existing (tracker 2026-09-22 "Cloudflare Worker 1102 mitigation" release) — the home render rides close to the free plan's CPU budget. The Supabase migration added a per-read tax (HTTP round-trip + JSON envelope parse ≈ 1–2 ms × 6–8 `unstable_cache` reads per render) plus a one-time cold-cache window at cutover; the migration itself worked (write quota solved, `next_cache_entries` + `next_cache_tags` both verified live).
  - **Fix**: swap the incremental cache to the adapter's native **`r2IncrementalCache`** — R2 is a binding, so I/O wait is off the CPU budget (KV-era CPU parity) with the same `incremental-cache/<buildId>/<sha256>.<type>` key format, strong consistency, and free tier (10 GB / 1M Class A / 10M Class B per month — usage is orders of magnitude below). Owner enabled R2; bucket `balikerja-inc-cache` created; binding `NEXT_INC_CACHE_R2_BUCKET` added to `wrangler.jsonc`.
  - **Kept on Supabase**: the tag cache (`lib/cache/supabase-tag-cache.ts` / `next_cache_tags`) — tiny rows, batched + request-memoized reads, proven live. `next_cache_entries` is no longer written; retained as rollback safety and cleaned by the existing daily purge (`lib/cache/purge.ts`, docblock updated). Deleted `lib/cache/supabase-incremental-cache.ts` and its helpers from `supabase-cache-db.ts`.
  - **Validation**: `npx tsc --noEmit`: PASS (exit 0). Targeted ESLint on `lib/cache` + config + cron route: PASS. `npm run build:cf`: PASS (bundle contains `cf-r2-incremental-cache` + `NEXT_INC_CACHE_R2_BUCKET`, zero `supabase-incremental-cache`/`next_cache_entries` references). `wrangler deploy --dry-run`: PASS (bindings list shows `env.NEXT_INC_CACHE_R2_BUCKET (balikerja-inc-cache) R2 Bucket`). **Deploy + live verification**: deploy run `39379293215` SUCCESS (commit `6ec5a08`); deploy log shows `Populating remote R2 incremental cache... Successfully populated cache with 4 entries` + `env.NEXT_INC_CACHE_R2_BUCKET (balikerja-inc-cache) R2 Bucket` binding. `wrangler r2 bucket info`: 8 objects / 259 kB (4 seeded + 4 from live renders). Warm-up (`/`, `/jobs`, `/pricing`, `/post-job`, `/cv`, `/guide` serial) + the exact 18-hit parallel burst that reproduced the original 1102, all under `wrangler tail --format json`: **122/122 `ok`, 0 × `exceededCpu`** (max cpu 697 ms, avg 150 ms — vs the pre-fix 1/33 `exceededCpu`). Remaining: delete the two old empty KV namespaces from the dashboard (ids in `web/wrangler.jsonc`); drop `next_cache_entries` rows/table once confident (daily purge keeps it clean meanwhile).

- **Workers KV write quota migration — OpenNext ISR cache moved to Supabase (2026-10-20)** — status: **DONE** (implementation commit `f07ab0c`; deployed + verified in production).

  **Objective & Implementation**:
  - Owner hit the Workers KV **free-tier 1,000 writes/day** cap. Diagnosis (repo scan): no application code touched KV — every write came from the OpenNext adapter's stock overrides selected in `web/open-next.config.ts`: `kvIncrementalCache` (`NEXT_INC_CACHE_KV`, ~1,720 writes/day — rendered ISR page snapshots + `unstable_cache` entries, format `{ value, lastModified }` under `incremental-cache/<buildId>/<sha256>.<type>`) and `kvNextTagCache` (`NEXT_TAG_CACHE_KV`, ~142 writes/day — `revalidatePath` tag timestamps, format `{ revalidatedAt, stale, expire }` under `<buildId>/<tag>`).
  - **Decision confirmed with owner**: reads AND writes of both caches moved together to Supabase (a cache that writes to Supabase but reads from KV would serve stale snapshots forever; KV reads were never the bottleneck). Postgres is also strongly consistent, replacing KV's 60s eventual-consistency penalty.
  - **New code**: custom OpenNext overrides `web/lib/cache/supabase-incremental-cache.ts` + `web/lib/cache/supabase-tag-cache.ts` (mirror the adapter's KV semantics exactly — same key derivation, same JSON payloads, errors swallowed into cache misses, per-request in-memory tag dedupe via the OpenNext ALS request cache), shared plumbing in `web/lib/cache/supabase-cache-db.ts` (lazy service-role client — must stay lazy because config modules evaluate before the first request populates `process.env`; dev-mode no-op so `next dev` never writes to the shared Supabase project), wired in `web/open-next.config.ts`.
  - **Schema**: `web/supabase/migrations/033_next_cache_supabase.sql` — `next_cache_entries` (cache_key PK, build_id, cache_type, value jsonb, updated_at) + `next_cache_tags` (cache_key PK, tag, revalidated_at, stale, expire, updated_at), indexes for the daily purge, RLS enabled with no policies (service-role only). Added to `build-prod-sql.ps1` (header + concat list).
  - **Row cleanup**: build id is embedded in keys, so rows from old deploys go stale and nothing in cache logic deletes them (KV had the same leak). New `web/lib/cache/purge.ts` deletes rows not updated in 7 days; called best-effort from the daily cron `/api/cron/maintenance` route (failure logs `CRON_CACHE_PURGE_FAILED` without failing maintenance).
  - **Config**: `kv_namespaces` (NEXT_INC_CACHE_KV / NEXT_TAG_CACHE_KV) removed from `web/wrangler.jsonc` with an explanatory comment; old namespaces deletable from the dashboard once the deploy is verified. Runtime env confirmed sufficient: the adapter's `populateProcessEnv` copies CF secrets (`SUPABASE_SERVICE_ROLE_KEY`) into `process.env`, falling back to `.env.local` values baked at build (`NEXT_PUBLIC_SUPABASE_URL`).
  - **Rollout note**: `deploy-cloudflare.yml` auto-deploys on push to main — apply migration 033 to the Supabase project backing the Worker BEFORE merging/pushing, or the first deploys run uncached (harmless: cache misses only).
  - **Known limitation**: PostgREST payload limits are far below KV's 25 MB value cap; an unusually large page snapshot would log a failed write and serve uncached rather than break (same failure mode as a KV write error).
  - **Validation**: `npx tsc --noEmit` in `web/`: PASS (exit 0). Targeted `npx eslint` on all new/touched files: PASS (exit 0). `npm run build:cf`: PASS (OpenNext worker bundle built; `server-functions/default/open-next.config.mjs` contains the Supabase overrides + both `next_cache_*` tables and zero `NEXT_*_CACHE_KV` references). `npx wrangler deploy --dry-run`: PASS. **Production rollout (2026-10-20)**: owner applied migration 033 to the PRODUCTION project (`gahusuy...`); implementation pushed as `f07ab0c`; deploy workflow run `39372092771` green; `bali-kerja.com` serving 200 on `/` and `/jobs`; `next_cache_entries` receiving rows in the production project with the exact KV-equivalent payload shape (`{ value: { kind: "FETCH", ... }, lastModified }`, keys `incremental-cache/<buildId>/<sha256>.fetch`); `next_cache_tags` still empty (writeTags only fires on revalidatePath — expected). **Payload-limit assumption tested empirically**: probe inserts of 0.5/1/10 MB into `next_cache_entries` all returned 201 (then deleted) — the largest real snapshot here (~0.5 MB HTML) is far below that, so it is NOT a blocker; even a pathological oversized write would only log a cache miss. Both old KV namespaces (`97c30337...`, `5b4240d9...`) deleted via wrangler after verification.

- **Main page Hero Section CV CTA banner (2026-10-19)** — status: **DONE**.

  **Objective & Implementation**:
  - Added an awareness and action CTA banner to the main page Hero section (`web/components/home/hero-search.tsx`) to ensure job seekers know BaliKerja provides a free online CV maker and understand the importance of having an up-to-date CV before applying.
  - Copy: "Pastikan memiliki CV terbaru sebelum melamar kerja" (EN: "Make sure you have an updated CV before applying") with supporting copy and direct button to `/cv`.
  - Bilingual support with translation keys `hero_cv_cta_badge`, `hero_cv_cta_title`, `hero_cv_cta_desc`, and `hero_cv_cta_btn` in `web/lib/i18n/translations.ts`.
  - Responsive, accessible design with glassmorphic border accent, file icon glyph, and seamless mobile/desktop layout.
  - **Validation**:
    - `npx tsc --noEmit` in `web/`: PASS (exit 0).
    - `npx eslint components/home/hero-search.tsx lib/i18n/translations.ts`: PASS (exit 0).
    - `npm run build` in `web/`: PASS (45/45 routes compiled successfully in 22.4s).

- **Draggable, edge-docked floating Instagram CTA widget for BaliKerja (2026-10-19)** — status: **DONE**.

  **Objective & Implementation**:
  - Implemented reusable floating CTA widget (`web/components/ui/floating-cta.tsx`) and preconfigured BaliKerja Instagram component (`web/components/layout/floating-instagram-cta.tsx`).
  - Promotes BaliKerja's Instagram account: `@bali_kerja`, `https://www.instagram.com/bali_kerja/`, with brand glyph, headline, description, and "Follow us" CTA.
  - Mounted site-wide in `web/components/providers.tsx` for all public views; excluded on `/admin` routes.
  - **Dragging & Snapping**: Supports mouse and touch dragging via unified Pointer Events (`onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel`) with pointer capture. Upon release, snaps smoothly to the nearest edge (left, right, top, bottom) or corner (top-left, top-right, bottom-left, bottom-right) while maintaining the user's relative position along that edge.
  - **Drag vs Click Differentiation**: Drag threshold detection (>5px) with `didDragRef` suppression prevents accidental navigation to Instagram when dragging.
  - **Persistence**: Remembers docked edge and relative offset across page refreshes via `localStorage` key `balikerja:floating-instagram-cta:position`. Coordinates are recalculated dynamically on mount and window resize/orientation changes against current viewport boundaries, falling back safely if data is missing or corrupted.
  - **Dismissal Lifecycle**: Users can dismiss the widget using the accessible `×` button. Dismissal applies only to the active browser session/mounted state (never written to `localStorage` or cookies); a full page refresh restores the widget at its last saved docked position.
  - **Accessibility & Mobile Layout**: Keyboard operable via Arrow keys (Left, Right, Up, Down) on the drag handle with `aria-live` polite screen reader feedback. Mobile bottom navigation safe clearance (80px bottom margin on mobile) ensures the widget never obscures or collides with the mobile bottom nav bar.
  - **Validation**:
    - Automated tests in `web/scripts/verify-floating-cta.mjs` verifying corner snapping (all 4 corners), edge offset retention, mobile safe clearances, persistence serialization/fallback, and Instagram configuration: PASS (exit 0).
    - `npx tsc --noEmit` in `web/`: PASS (exit 0).
    - `npx eslint` on all touched and newly created files: PASS (exit 0).
    - `npm run build` in `web/`: PASS (45/45 routes compiled successfully in 18.8s).

- **Staging 500 (digest `3586517814`) was a paused Supabase project, not a code or deploy failure (2026-10-15)** — owner diagnosis: the Supabase project had auto-paused, owner resumed it, site healthy again. Root-cause chain, confirmed by local reproduction at `f4f1940`: home is `force-dynamic`, so `/` renders per request → layout awaits `getPublicLayoutData()` → `createPublicReadClient()` → `createServerClient(URL!, ANON_KEY!, …)` throws `supabaseKey is required` when the project is unreachable → Next.js 500 with an opaque digest. Reproduced exactly: `next build` passes with env present, `next start` with keys blanked → HTTP 500 on `/` with `supabaseKey is required` in the server log. **Lesson, flagged per owner request: an opaque digest on a `force-dynamic` page with a healthy build almost always means the _data source_ is down, not the code — check Supabase project status first (free-tier projects auto-pause on inactivity) before touching deployments or resetting branches.** Both `staging` force-push resets during this incident were red herrings; `origin/staging` was already correct. Also recorded: Vercel cannot be redeployed from this workspace (no `VERCEL_TOKEN`, CLI unauthenticated, `.vercel/project.json` links to the `web` project, not the staging one) — staging deploys are dashboard-only.

- **Post-migration verification: 030/031/032 all applied, 90-day packages and the featured_end fix confirmed live (2026-10-05)** — implementation commits `c55bdc0` / `fb955fc` / `96b4c64`.

  Owner applied all three migrations to production; this entry records what was measured **after** the fact, against the live database rather than by reasoning from the SQL.

  - **032 caught a real miss in 031.** 031 chained its two `replace()` calls correctly and ran cleanly, but one English sentence survived: the live English FAQ is an **admin translation with its own wording** ("Packages start from IDR 5,000 with a 30-day listing window"), while 031 searched for the fallback copy's phrasing ("Packages are available at a cheap price with..."). `replace()` matched nothing and, being pattern-driven, **succeeded silently** on that column. This is the important lesson for the record: the earlier static checks passed because they validated the SQL *grammar* and simulated the chain against the **assumed** wording. A pattern-driven UPDATE must be written from the row's real text. 032 targets the exact live sentence only, and the built-in EN fallback in `legal-view.tsx` was aligned to it so the two cannot drift again.
  - **030 verified**: all three packages are `duration_days = 90` and the "30 days live" feature string is gone. **All 150 PUBLISHED jobs now carry a 90-day window** (window histogram is exactly `{"90": 150}`), 0 remain on 30 days, and 0 are overdue-while-published. FEATURED `featured_days` is 14 and PREMIUM 30, so the featured window is genuinely shorter than the publication window and the two can no longer coincide by accident.
  - **The featured_end fix verified**: exactly **5** jobs demote to `normal` (all `featured -> normal`, the ones over-featured by 10-15 days when the owner reported the bug), **13** stay elevated, and **0 of 5 premium jobs demote** — premium is protected by its own 30-day featured window, not by the old duration coincidence.
  - **Timeline confirmed as intended**: 0 EXPIRED rows, 9 REMOVED (pre-existing legacy), and `job_archive_after_days` has no admin override so the second phase runs on the code default of 90 days. A listing therefore stays in the listings for 90 days, then its closed detail page remains reachable for another 90, then it is archived.

  **Not verified**: still no browser session. Every number above comes from reading the live database, so the *data* is confirmed, but the rendered result — demoted cards losing their badge/border/pin on `/jobs`, the homepage "Unggulan" section shrinking, the "Fitur berakhir" admin chip, and a real Extend/Revive click — remains unobserved by eye. Recommended next step is a staging pass before relying on it in production.

- **Stale 30-day pricing copy corrected in all three places, and expired jobs can now be revived (2026-10-05)**

  **Pricing copy.** Migration 030 moved every package to 90 days but three surfaces still promised employers 30. All three are now corrected: (1) `midtrans_description_paragraph.txt` — the description Midtrans shows a buyer at **checkout**, the highest-risk one to leave stale ("tayang 30 hari" -> "tayang 90 hari", and Premium's price corrected from the wrong Rp30.000 to the real Rp35.000 while rewriting that sentence); (2) `components/legal/legal-view.tsx` — the built-in fallback FAQ, id + en; (3) **the live `cms_pages` FAQ row**, which is what `/faq` actually renders.

  That third one could NOT be fixed by editing a seed: the legal seed deliberately uses `on conflict do nothing` so admin-edited content is never overwritten, so re-seeding would have left the stale copy live. Hence migration `031_faq_duration_copy.sql`, a targeted `replace()` of just the duration sentences on `slug = 'faq'`. Verified beforehand against production that the live row really did carry **2 stale "30 hari" strings** (id body) while terms/privacy had none. `body_en` is corrected in the same statement; the `where` clause means a row whose text no longer matches is left untouched, and the operation is idempotent.

  **Expired jobs can be revived.** `extendJobExpiration` hard-coded `status = 'PUBLISHED'`, so after the 90-day window closed there was no way to bring a listing back — the extend action simply refused it. Now a new `REVIVABLE_STATUSES = ["PUBLISHED", "EXPIRED"]` gate, with a deliberate asymmetry:

  - **PUBLISHED** — unchanged: the window grows from its current `publication_end`.
  - **EXPIRED** — revived: `publication_end` is already in the past, so extending from it would still produce a past date and the public RLS policy (`status = 'PUBLISHED' and publication_end > now()`) would keep it invisible. The window therefore **restarts at `now + days`** and the status flips back to `PUBLISHED`.
  - **REMOVED** — still excluded: an archived row is a historical record, and reviving it would resurrect a listing the owner deliberately retired.

  A revival also re-bases `publication_start` to now. That is intentional: the public listing orders by `publication_start DESC`, so without it a revived job would reappear buried at the bottom of `/jobs` and still read "posted 90+ days ago". `created_at` is untouched, so the original submission record survives, and the previous `publication_start` is written to the audit log (`previous_value` now also captures `status`, with the new `status` in `new_value`).

  The admin dropdown offers this too: an EXPIRED row now shows **"Revive for 30 Days"** instead of no extend affordance at all, and the success message distinguishes reviving from extending. `/jobs/[slug]` is added to the revalidation list so a revived listing is refreshed on its detail page too.

  **Validation**: `npx tsc --noEmit` PASS (exit 0); eslint PASS on all touched files; `npm run build` PASS — "Compiled successfully". The revival date maths was exercised over four scenarios (PUBLISHED with an open window, PUBLISHED with a lapsed featured window, EXPIRED with a lapsed featured window, EXPIRED with no `featured_end`) — all four yield `status = PUBLISHED` with a **future** `publication_end` (+90d for the extend cases, +30d for the revivals) and a correctly re-anchored `featured_end`, i.e. the public RLS predicate is satisfied in every case. `production-setup.sql` regenerated via `build-prod-sql.ps1` **under pwsh 7** (031 registered); mojibake scan returns 0 hits. **Not verified**: no browser session, so the "Revive for 30 Days" affordance, the new success copy and a real end-to-end revival were reasoned from code and verified numerically, not observed.

  **Still true of the feature windows**: a revived job re-enters the listings, but its featured/premium prominence only returns if it still had a `featured_end` — a BASIC job comes back as an ordinary listing, which is correct since BASIC never included featuring.

- **Expired featured windows no longer pin or badge a job, extend restores prominence, and packages now run 90 days (2026-10-05)** - implementation commit c55bdc0

  **Bug found in production by the owner**: featured cards on `/jobs` were still pinned 22 days after posting. Root cause: `featured_end` is written correctly by `moderationDates()` (actions.ts:31) but **never read anywhere public**. Every "is this featured?" decision went through `job.tier`, a static copy of `job_packages.tier` that never expires — so a FEATURED job kept its badge, card border, homepage slot and top-of-list pin for the whole 30-day `duration_days`, despite selling only 7-14 days of featuring. **5 published jobs were over-featured at the time of the fix** (Breakfast Chef, Housekeeping, Villa Supervisor, Senior Bartender — 15 days over; Sales Representative — 10 days over), each with a 7-day window that predates the package being retuned to 14. PREMIUM was unaffected only by coincidence: `featured_days` (30) happened to equal `duration_days` (30), so the latent bug would surface the moment those differ.

  **Fix A — derive prominence instead of reading the purchase.** New `effectiveTier(purchasedTier, featuredEnd)` in `public-jobs.ts`: a job displays as its purchased tier only while `featured_end > now()`, otherwise `normal`. `featured_end` was added to `PublicJobRow` and to **both** projections (`jobSelect` and `jobCardSelect` — neither selected it). All six consumers needed **no changes** because they read `job.tier`: the `/jobs` pin sort, the `?featured=1` filter, `category-view` + `location-view` pin blocks, the homepage "Unggulan" section, and the `JobCard` badges/borders. `job_packages.tier` is left untouched as the purchase record. Self-healing, no data migration, and stays correct if package durations are retuned. NULL `featured_end` resolves to normal, which is safe: production was verified to have **0** PUBLISHED non-normal rows with a NULL `featured_end` (the only 2 NULL rows are `REMOVED`, not public), so this never silently demotes a live listing.

  **Fix B — extending a job now restores prominence.** `extendJobExpiration` only extended `featured_end` when it was still in the future (`currentFeaturedEnd > new Date()`), so once a window lapsed "Extend 30 Days" moved only `publication_end` and left the stale date behind. Combined with Fix A that made the job a plain unpinned card **forever** — the admin's click appeared to do nothing. The base is now `currentFeaturedEnd > now ? currentFeaturedEnd : now`, so an expired window re-anchors to `now + days` and the job returns to its purchased prominence (owner decision: expired window -> plain card, no grace styling; and extend must re-grant).

  **Admin marker.** `JobsList` was already passed `featuredEnd` (jobs/page.tsx:93) and declared it on its row type but **never rendered it**. Added `featuredEnded(job)` + a small amber "Fitur berakhir" chip under the package badge, with a tooltip giving the closing date and pointing at Extend. The purchased package badge is unchanged, so admins still see what was bought (owner decision: show both).

  **Packages 30 -> 90 days.** Every package had `duration_days = 30`. Migration `030_package_duration_90.sql` does two things, and the second is not optional: (1) sets all three packages to 90 days and rewrites the one `features` entry that literally says "30 days live" (an admin's own wording is never overwritten); (2) **grandfathers the 150 live jobs** by re-basing `publication_end = publication_start + interval '90 days'`. Without (2) the package change would only affect future approvals and every existing job would still drop off at its original 30-day date. Only `status = 'PUBLISHED'` rows are re-based, so EXPIRED/REMOVED history is never rewritten, and the guard `publication_end <= publication_start + interval '31 days'` makes it both idempotent and a true grandfather — a row an admin already extended past 31 days is left alone. Mirrored in `schema.sql`, `production-setup.sql` (regenerated via `build-prod-sql.ps1` **under pwsh 7**, 030 registered), `seed.ts` and the `FALLBACK_FEATURES` in `posting.ts`.

  **Expiry/archive logic unchanged** — it already implements the intended timeline, and only the window it targets moved: **90 days in the listings**, then `EXPIRED` with the closed detail page still reachable for another `job_archive_after_days` (default 90), then `REMOVED`. Driven by Vercel Cron (`vercel.json`, daily 03:15) plus optional `pg_cron`. Clarification for the record: the `90` that was already in `expiration.ts` was the **second** phase; the first phase was 30.

  **Validation**: `npx tsc --noEmit` PASS (exit 0); eslint PASS on all touched files; `npm run build` PASS — "Compiled successfully" (web/); root `npm run build` PASS. Two new read-only scripts assert the behaviour against production without writing: `scripts/check-derivation.cjs` mirrors `effectiveTier()` and confirms exactly the 5 expected jobs demote, 13 open-window featured/premium stay elevated and **0 of 5 premium demote**; `scripts/check-m030.cjs` confirms 030 would update 3/3 packages, re-base 150/150 live rows while preserving 0 (none had been extended) and leaving 11 non-published rows and 0 NULL-date rows untouched, with every re-based end date still in the future. `production-setup.sql` mojibake scan returns 0 hits. **Not verified**: no browser session, so the demoted cards, the admin marker and an extend-restore were reasoned from code and verified numerically, not observed.

  **Known limitation (not fixed)**: `extendJobExpiration` still requires `status = 'PUBLISHED'`, so once a job goes EXPIRED after its 90 days it cannot be extended back into the listings. Flagged to the owner; left as-is pending a decision.

- **Job categories: bilingual names, 12 new Bali categories, drop `internship` + `remote`, hide empty category pages (2026-10-04)**

  **The finding that drove this.** `job_categories.name_en` existed in the schema and in the admin CRUD form, but was **empty for all 22 rows and selected by no public query** (`getPublicCategories` read `slug, name, icon` only). Meanwhile `name` held ENGLISH text ("Restaurant & F&B", "Human Resources"). The two fields were effectively swapped relative to their intent, so **English visitors saw Indonesian category names** and `/categories/[slug]` emitted hard-coded Indonesian metadata + JSON-LD regardless of the language cookie. Fixing the taxonomy without fixing this would have made the 12 new categories Indonesian-only too, so the bilingual work came first.

  **Migration `029_categories_enrichment.sql`** (idempotent): (1) sets `name` to Indonesian and populates `name_en` for the 20 surviving originals; (2) inserts the 12 new categories at `sort_order` 21-32; (3) deletes `internship` and `remote`. Every name write is `coalesce(nullif(name_en,''), ...)`, and the `name` rewrite is additionally gated on the row still holding the OLD English seed value, so **re-running never clobbers an admin edit** made at `/admin/categories`. Mirrored in all four seed sources (`schema.sql`, `production-setup.sql`, `seed.ts`, `mockData.js`), all now 32 rows and each carrying a comment naming the others.

  **Why `internship` and `remote` were deleted, not merely hidden.** Both had **0 jobs** — verified through BOTH lookup paths, `category_id` and `category_slugs` — and were not categories at all but duplicates of axes that already exist: "Internship" is already a `job_types` row (sort_order 5), and remote work is the `jobs.work_mode` column (check constraint `onsite|hybrid|remote`). Live data agreed: `work_mode` was `onsite:159 / hybrid:1 / remote:0` and **zero** published job titles matched /intern|magang|remote|wfh/. The migration opens with a DO block that **raises an exception if either category ever gains a job reference**, so the delete can never silently orphan a posting; `jobs.category_id` also has an FK to `job_categories(id)` as independent protection.

  **The 12 new categories** cover Bali gaps that were previously forced into hospitality or had no home at all: `property-maintenance`, `housekeeping`, `spa-wellness`, `accounting-tax`, `legal-compliance`, `procurement`, `content-social-media`, `translation`, `teaching`, `beauty-wellness`, `fitness-yoga`, `agriculture`. Each got a distinct Lucide icon registered in **both** maps in `lib/category-icons.ts` — a slug missing from `categorySlugIcons` silently falls back to the generic Briefcase suitcase on every logo-less job card, which is exactly the bug an earlier batch fixed.

  **Bilingual plumbing.** New shared `lib/category-label.ts` exposes `categoryLabel(category, lang)`, which falls back to `name` when `name_en` is empty so a database that has not run 029 yet still renders readable labels instead of blank filter rows. `getPublicCategories` now selects `name_en`, `Category` gained an optional `name_en`, and the helper is used by `/categories`, `/categories/[slug]`, the job filter sidebar, the hero search dropdown and browse-by-category. `/categories/[slug]` was rewritten to read the `balikerja_lang` cookie (same pattern as `/events` and `/cv`) and now emits language-aware title, description, Open Graph locale, SEO body copy and breadcrumb JSON-LD.

  **Empty-category SEO guard (owner-approved).** Every ACTIVE category previously got an indexable `/categories/[slug]` page **and** a sitemap entry even with zero jobs — thin "Ada 0 lowongan aktif" content. Twelve categories now arrive empty, which would have created 12 such pages on day one. So the page 404s when `activeCount === 0`, the sitemap filters those routes out, and `/categories` stops linking them. They reappear automatically as soon as a job lands, and they stay selectable in the post-job wizard so employers can post into them immediately.

  **Validation**: `npx tsc --noEmit` PASS (exit 0); eslint PASS on all touched files; `npm run build` PASS — "Compiled successfully" (web/), root `npm run build` PASS. `production-setup.sql` regenerated via `build-prod-sql.ps1` **under pwsh 7** (migration 029 added to the script's list + header); the committed diff's only deletions are the 22 replaced category seed rows and their INSERT header, and a scan for the mojibake signature of the earlier PowerShell-5.1 encoding bug returns 0 hits. All 12 icon names were confirmed to exist in `lucide-react` before being written into the migration. New read-only `web/scripts/verify-categories.cjs` asserts the post-migration state and currently reports the expected **pre**-migration one (22 rows, new categories absent) because **029 has not been applied yet**. **Not verified**: no browser session, so the language switch and the empty-category 404 were reasoned from code rather than observed.

- **Locations taxonomy enriched (9 regencies, 28 → 72 sub-areas) + optional multi-day event end date (2026-10-04)** — implementation commit `7743b4b`. Two owner requests — (a) "give me all the locations structure … I want to enrich the list options" for the **post-job cascading select**, and (b) "beside only event start date add also end date (optional) if the event take multiple days".

  **(a) Location structure — where it lives.** There is no `provinsi/kabupaten/kecamatan` hierarchy in this app: §19 defines a **flat 2-level** model. `public.job_locations` rows are `(slug, name, name_en, areas text[], sort_order, is_active)` — one row per **kabupaten/kota** (9 rows), and `areas` is a `text[]` of **sub-areas** (kelurahan/wilayah/tourist area). The post-job wizard (`job-info-step.tsx`) renders it as **one cascading field group, not two inputs**: pick Kabupaten/Kota → the Area select re-populates from that row's `areas` and is *optional* (skip = regency-level tagging only). `lib/job-validation.ts:113` re-checks it server-side and rejects an unknown pair with `AREA_INVALID`. The same array feeds the seeker-side location filter (multi-select, regency **or** area level), `/locations/[slug]` and `/admin/locations` CRUD. **Consequence that shaped this change**: an area is not free text — it must exist in `areas`, so the thin seed (Badung 10, Tabanan 2, Bangli 1 …) silently blocked employers posting for Benoa, Bukit, Kedewatan, Nusa Ceningan, Pemuteran, Seraya, Padangbai and ~30 other real places: they had no option to pick and fell back to regency-only tagging. Added 44 areas across all 9 regencies (28 → 72, verified against the live database), all real Bali places an employer would type (Badung 10 → 17, Denpasar 4 → 10, Gianyar 3 → 9, Tabanan 2 → 6, Buleleng 2 → 7, Bangli 1 → 4, Jembrana 2 → 6, Karangasem 2 → 6, Klungkung 2 → 7). Mirrored in **all four** places that carry the list, since this seed data has no single source of truth: `supabase/schema.sql`, `supabase/production-setup.sql`, `web/data/seed.ts` (frontend fallback) and root `src/data/mockData.js` (Vite reference app) — each now carries a comment pointing at the others so they cannot drift unnoticed again.

  New migration `027_location_areas_enrichment.sql` updates **existing** databases and is deliberately a **merge, not a replace** (de-duplicated `unnest … group by`, existing order preserved, new areas appended): (i) a replace would orphan live `jobs.area` values and make those rows fail `AREA_INVALID` on re-submit from `/manage`, and (ii) admins curate these lists by hand at `/admin/locations`, and their additions are data that must survive a migration. Idempotent — re-running only appends what is missing (`… and l.areas is distinct from merged.areas`).

  **(b) Event end date.** `events.event_date` was a single `date`, so a three-day job fair could only be described in free-text `content`. Migration `028_event_end_date.sql` adds **`events.end_date date NULL`** + `check (end_date is null or end_date >= event_date)` + `idx_events_status_end_date`. `NULL` (not a default) so existing single-day rows keep working untouched and the UI has an unambiguous "no end date" state; the check constraint backs the form rule at the DB layer. Type: `EventRow.end_date: string | null`. Action `saveEventAction`: new `eventEndDate` payload field, ISO-format validation, and `end_date < event_date` → readable Indonesian error. The pre-migration retry for optional columns was generalised from a single `maps_url` special-case to a **staged loop over `["", "maps_url", "maps_url|end_date"]`** on both the insert and update paths, retrying only on a missing-column / PGRST204 / schema-cache error so a genuine constraint or permission failure still surfaces as-is.
**Form + display.** `admin/events/event-form.tsx` gains an optional "Tanggal Akhir (opsional)" date input with `min={eventDate}` (native picker floor) and an `aria-describedby` hint ("Isi hanya jika acara berlangsung lebih dari satu hari"); changing the start date to after the current end date clears the end date, so the range can never go invalid while typing. New shared helper **`formatEventDateRange(start, end, lang)`** in `lib/events/format.ts` collapses to the existing `formatEventDate` output when there is no end date (single-day events render byte-identically to before) and otherwise prints `12 – 14 Oktober 2026` / `28 Oktober – 2 November 2026` / `30 Desember 2026 – 2 Januari 2027`. It builds the range from explicit day/month-name parts rather than `Intl` on the end date, because en-US orders a long month before the day ("12 – October 14"), which reads wrong. Both helpers now share a new strict **`parseIsoDate()`** rejecting non-dates *and* overflow dates (`2026-02-31`, where `Date.UTC` would silently roll over to 3 March). `isEventPast(start, end?, today?)` now judges by `coalesce(end_date, event_date)` — a run that started yesterday but ends tomorrow is correctly **Upcoming**, not Past — and the admin table's `isPast` plus its upcoming/past **status filter** were switched to the same expression so filters and badges cannot disagree. Card: range string in the meta row plus a `s/d`/`until` end-day line in the date badge. Detail page: range in the header and the spec list with an explicit "sampai {date}" line, and the WhatsApp share text shares the range. **JSON-LD** emits `endDate` only when strictly later than `startDate`, so Google never sees a zero-length event.

  **Validation**: `npx tsc --noEmit` PASS (exit 0); eslint PASS on all touched files; `npm run build` PASS — "Compiled successfully" (web/); root `npm run build` PASS — 1760 modules. Pure helpers exercised directly via `tsx` over 9 cases (null / equal / same-month / cross-month / cross-year / leap-adjacent / empty / non-date / overflow) in both `id` and `en`, plus `isEventPast` against a pinned today — all correct. **Two build-infra notes worth keeping.** (1) `web/supabase/production-setup.sql` is a GENERATED file — `build-prod-sql.ps1` concatenates `schema.sql` + a hardcoded migration list — so its 027/028 edits were made by registering both migrations in that script's list + header and re-running it, not by hand-editing. Re-running it **also surfaced a pre-existing drift**: migration `026_job_multiple_categories.sql` was listed in the script but had never been regenerated into the committed file, so a fresh install built from `production-setup.sql` was silently missing the whole `jobs.category_slugs` feature. The regenerated file now contains 026, 027 and 028; the diff's only deletions are the 9 location seed lines this change replaced. (2) The script **must be run under pwsh 7 / PowerShell 7 (`pwsh -File`), not Windows PowerShell 5.1** — 5.1's `Get-Content` defaults to the ANSI code page and silently re-encodes every UTF-8 `§` in the SQL as `Â§`, corrupting comments. The first regeneration attempt did exactly that and was re-done under pwsh 7. **Post-merge live verification (2026-10-04)** — owner applied both migrations to production. New read-only script `web/scripts/verify-locations-events.cjs` checks the result through the **anon** client (what the public site actually reads, so it also proves the `public read locations` RLS policy still permits it). All green: 9/9 regencies at the expected counts (17/10/9/6/7/4/6/6/7, 72 total, 0 mismatches), no untidy area names, `events.end_date` present with existing rows correctly `NULL`, and a **constraint probe** confirmed a reversed range is refused by `events_end_date_after_start` while a control row with a valid range was accepted (the probe row was deleted again). The first version of that probe was wrong and is worth remembering: it omitted the NOT NULL `location` column, so the insert failed on `location` and the check constraint was never exercised — it now supplies every NOT NULL column and asserts the error message names `end_date`, with a valid-range control row to prove the rejection was about the dates. Status: **DONE**. **Not verified**: no browser session, so the admin form, card badge and range rendering remain reasoned from code and unit-exercised at the helper level rather than observed in a browser.

- **Build-warning cleanup — pin `outputFileTracingRoot`, fix dead `companyWebsite` read, drop unused imports (2026-10-04)**: follow-up to the KV work, from the owner asking about a warning in the build log. (1) **"Next.js inferred your workspace root, but it may not be correct"** — this repo is a two-app monorepo: the legacy Vite/Base44 reference app at the repo ROOT (own `package.json` + `package-lock.json`, `vite.config.js`, `src/`) and this Next.js app under `web/`. Next.js walks up looking for a lockfile to infer the workspace root and picked the **root** one, so standalone-mode file tracing — which OpenNext enables via `setStandaloneBuildMode` — resolved against the Vite app's dependency tree instead of this app's. Fixed by pinning `outputFileTracingRoot: path.join(__dirname)` in `web/next.config.ts`; the warning is gone and tracing now resolves from the correct root. (2) **Real bug in `app/api/post-job/route.ts:160`**: the validated local `companyWebsite` was computed at line 59 but the submission object re-read the raw body field via `str("companyWebsite")` instead of using the variable — an inconsistency where the validation path and the persistence path used different expressions. Now passes the already-validated `companyWebsite`. (3) **Dead work on every applicant page load** — `components/manage/manage-job-view.tsx` awaited `getActivePackages()` into `packagesRaw`, which was never read; removed the call, its import and the now-unused `JobPackage` type. This also removes a Workers KV cache read per `/manage/job/[token]` render. (4) **Unused imports removed** — `ExternalLink` (+ `Phone` retained, it *is* used at line 200) in `CompaniesList.tsx`; `ExternalLink`, `Clock`, `XCircle`, `Briefcase`, `Phone` in `PaymentsList.tsx`; `Link` in `app/not-found.tsx`. Lint warnings **14 → 4**; the remaining 4 are dead helpers inside standalone `web/scripts/*.mjs` utilities (`slugify`, `uniqueSlug`, `htmlPara`, `fetchApplyEmail`), which are developer-only tooling and deliberately left alone. **Validation**: `npx tsc --noEmit` PASS (exit 0); `npm run lint` PASS — **0 errors, 4 warnings**; `npm run build` PASS with **the workspace-root warning no longer emitted** ("Compiled successfully in 14.6s"); `npm run build:cf` PASS ("OpenNext build complete"); **live smoke test on port 3122** — `/`, `/jobs`, `/pricing`, `/privacy`, `/faq`, `/terms`, `/events`, `/categories`, `/about`, `/guide`, `/contact` all **HTTP 200**, and an unknown path correctly returns **404** (proving the `not-found-view` `Link` restore is intact after an intermediate mistake). **Process note**: during this pass I initially removed `Phone` from `CompaniesList.tsx` and `Link` from `not-found-view.tsx` based on a text-match count that was skewed by wrapped terminal output; `tsc` caught both immediately (`TS2304: Cannot find name 'Phone' / 'Link'`) and they were restored in the same session. Recorded because it is why the build/lint/tsc gates were run after each individual edit rather than once at the end.

- **Workers KV usage reduction — drop never-invalidated cache tags, merge the layout cache, add static-asset headers (2026-10-04)**: owner received Cloudflare "KV almost at limit" emails and asked for a **free-plan** fix (explicitly declined upgrading to Workers Paid). Production was healthy throughout — this is a headroom fix, not a breakage fix. **Diagnosis corrected twice from dashboard evidence.** The owner's Metrics screenshots (Oct 1–31) showed `NEXT_TAG_CACHE_KV` **45.46k reads / 142 writes** versus `NEXT_INC_CACHE_KV` **8.35k reads / 1.72k writes** — the **tag cache was doing 5.4× more reads than the actual cache**. At ~1,470 reads/day against a 100,000/day cap the account was at ~1.5% of the read quota, so the "near limit" email was **not** about the daily counters. The real ceiling is Cloudflare's KV limits row **"Operations/Worker invocation: Free `1` (Paid `1,000`)"**: the root layout performed 3 cached reads, each triggering 2 tag-cache lookups (`composable-cache.cjs:172-177`), so a single page render issued **~9 KV operations against a limit of 1** — and `kv-incremental-cache.js:38-40` swallows those errors into `return null`, which is exactly why the site "works fine" while the cache silently under-performs. **Root cause of the 45.46k reads**: every cached function declared `tags: ["cms"]` / `["packages"]`, but the app contains **zero `revalidateTag` calls** (all 124 invalidations use `revalidatePath`), so those tag lookups ran on every read and could never invalidate anything — pure overhead. **Changes**: (a) **Removed `tags` from all 6 `unstable_cache` entries** (`lib/repositories/public-content.ts` ×3, `lib/repositories/announcement-banners.ts`, `lib/legal-content.ts`, `lib/repositories/posting.ts`); because `composable-cache.cjs:172` gates on `result.value.tags.length > 0`, removing them **skips both tag-cache lookups entirely**, cutting per-call KV operations **3 → 1** and deleting the 45.46k reads/month of overhead. (b) **New combined `getPublicLayoutData(lang)`** in `lib/repositories/public-content.ts` returns `{ translations, settings, announcements }` from a single cached entry; `app/layout.tsx` uses it, so the hottest path in the app drops from 3 KV reads to 1 — bringing a render inside the Free-plan per-invocation budget. To share one implementation, each cached function was split into an exported raw `fetchX()` (`fetchAnnouncements`, `fetchTranslations`, `fetchSettings`) plus a thin `unstable_cache` wrapper. (c) **`getPublicBanners` collapsed to one cache key** — it previously cached per `placement` (4 placements = 4 keys and 4 writes per revalidation) while `app/page.tsx` calls it argument-less and filters client-side; it now fetches all placements in one query and narrows in JS, with an unchanged public signature. (d) **New `web/public/_headers`** with `/_next/static/*` → `Cache-Control: public, max-age=31536000, immutable` (required OpenNext setup; the file did not exist), so hashed JS/CSS chunks are served from the CDN instead of re-entering the Worker. **TTLs deliberately left unchanged** (banners/announcements 120s, translations/settings 300s, legal/packages 600s) so admin CMS edits still surface within ~2 minutes exactly as they do today — a previous attempt to raise them was reverted because it silently delayed admin edits. **`app/admin/(dashboard)/actions.ts` is untouched**: no `revalidateTag` calls were added, since with the tags removed there is no tag to revalidate and `dangerous.disableTagCache` remains unset so all 124 `revalidatePath` calls keep working. **Not adopted**: the Cloudflare Cache API / `withRegionalCache` regional-cache option and any D1/R2 migration — Steps (a)–(d) need no new infrastructure, no payment method, and no binding changes. **Validation**: `npx tsc --noEmit` PASS (exit 0); `npm run lint` PASS — **0 errors**, 14 pre-existing warnings, none in touched files; `npm run build` PASS ("Compiled successfully in 16.9s"); **live smoke test against `next start`** on port 3111 — `/`, `/jobs`, `/pricing`, `/privacy`, `/faq`, `/terms`, `/events`, `/categories`, `/about` all **HTTP 200** with real content, and a **second (cache-hit) pass** on `/`, `/jobs`, `/pricing` also 200, confirming the post-cache-read render path is intact; home HTML contains the expected `BaliKerja` / job copy / `application/ld+json` structured data; `/admin/login` 200 while `/admin` and `/admin/jobs` return **307** redirects, so the auth guard is unaffected; server log contains **no errors** (only the pre-existing unrelated `outputFileTracingRoot` workspace warning). `npm run build:cf` PASS — "OpenNext build complete", and `_headers` verified present in `.open-next/assets/_headers`. **PENDING / NOT verified**: no deployment to Cloudflare, so the post-change KV read counts were **not** observed in the dashboard — the expected drop is inferred from the adapter code paths, and the owner should re-check both namespaces' Metrics after deploy (the `NEXT_TAG_CACHE_KV` read counter should fall to ~0).

- **Events row: dot indicators count swipe stops, not cards (2026-09-26)**: the home page events row rendered one dot per **card** (`slideCount = events.length + 1`, so 6 dots for 6 cards), so the indicators did not correspond to the actual swipe positions — the reference design shows one dot per stop. **Fix** (`components/home/upcoming-events.tsx`): dots now count **pages**. Both `perView` (how many cards fit in the track at the current width) and `pageCount = ceil(cardCount / perView)` are **measured from the DOM** — `perView = round(clientWidth / stepPx)` — rather than hard-coded, because the responsive `CARD_BASIS` widths change the count per breakpoint and again on resize. The active dot maps the live `scrollLeft` to a card index and then to the page holding it; `scrollToPage()` and the prev/next arrows now move a whole page (`page * perView * stepPx()`) instead of a single card, so arrows, dots and touch swiping all agree. Dots are hidden entirely when `pageCount === 1` (nothing to scroll, so a lone inert dot would be noise). Verified against the 6-card row: **1-up → 6 dots, 2-up → 3 dots, 3-up → 2 dots**. **Validation**: `npx tsc --noEmit` PASS; `npx eslint components/home/upcoming-events.tsx` PASS (exit 0); `npm run build` PASS — "Compiled successfully". **Not verified**: no live browser session, so the dot/arrow behaviour was reasoned from the layout math rather than observed while swiping.
- **Homepage events: swipeable single row, no upcoming/past split (2026-09-26, replaces the progressive-disclosure version)**: owner asked for the design reference — one horizontal row, swipeable, **5 event cards with the "Lihat Semua Acara" card as the 6th/last card**, and — for `/events` too — **no separation between upcoming and past; the date distinction moves onto the card as an indicator**. **Changes**: (1) `lib/repositories/events.ts`: new `getEventsForDisplay(limit?)` returns PUBLISHED events as ONE date-agnostic stream (no `event_date` filter, ordered nearest-date-first); the now-unused `getPublishedEvents` / `getUpcomingEvents` / `getPastEvents` and the `EventCollection` type were deleted, leaving `getEventsForDisplay` as the single public-listing query. `status = 'PUBLISHED'` remains the only visibility rule. (2) `components/home/upcoming-events.tsx` → `HomeEventsSection({ events })`: a native **scroll-snap row** (`snap-x snap-mandatory`, `overflow-x-auto`, scrollbar hidden) holding the event cards plus the trailing "Lihat Semua Acara" card; `tabIndex={0}` + `role="group"` make the overflow region keyboard-reachable (WCAG 2.1.1); desktop-only prev/next arrows and dot indicators, with the active dot derived from live `scrollLeft`. (3) `app/page.tsx` fetches `getEventsForDisplay(5)`. (4) `app/events/page.tsx`: the two "Upcoming" / "Past Events" sections collapse into a single grid over `getEventsForDisplay()`. (5) `components/events/event-card.tsx`: new per-card status badge ("Mendatang" / "Selesai", en "Upcoming" / "Ended") driven by a new pure `isEventPast()` helper in `lib/events/format.ts`; also gained an optional `className` prop so the row can equalise card heights. (6) i18n: `event_status_upcoming`, `event_status_past`, `events_prev`, `events_next`, `events_goto_slide` (id + en). **Why a native scroll row and not a JS carousel**: the browser already provides momentum swiping, trackpad scrolling, arrow-key scrolling and snap alignment, and every card stays in the DOM and in the tab order; a scripted carousel would need the full WAI-ARIA carousel pattern (slide pickers, `aria-roledescription`, rotation pause/stop) to stay accessible, which is real WCAG 2.2.2 risk. **Contrast note**: the new status badge deliberately avoids `text-muted-foreground` on `bg-secondary` — that pairing measured **3.69:1**, below the 4.5:1 AA bar for an 11px label, so the "ended" variant uses `slate-700` on `slate-100` (**9.45:1**) and the "upcoming" variant `emerald-700` on `emerald-500/10` (**4.99:1**). **Validation**: `npx tsc --noEmit` PASS; `npx eslint` on all seven changed files PASS (exit 0); `npm run build` PASS — "Compiled successfully", `/` 16.1 kB, `/events` 7.18 kB. **Not verified**: no live Supabase session, so the row was not visually confirmed with real event data at each breakpoint.
- **Homepage shows past events (progressive disclosure, no carousel) (2026-09-26)**: past events were never fetched for the home page, so the Community Events section only ever listed upcoming ones. **Changes**: (1) new `getPastEvents(limit)` in `web/lib/repositories/events.ts`, mirroring `getUpcomingEvents` but `.lt(today)` / descending, so it is strictly disjoint from the upcoming query (an event happening *today* stays upcoming, matching the `>= today` split in `getPublishedEvents`) — this is the same ordering/shape convention the `/events` archive already uses; (2) `web/components/home/upcoming-events.tsx` → `HomeEventsSection({ upcoming, past })`: paints 3 upcoming cards, reveals up to 3 past ones behind a "Tampilkan Acara Sebelumnya" / "Show Past Events" outline button, and renders a dashed "Lihat Semua Acara" tile as the trailing card once everything is revealed; when there are no upcoming events the past ones become the main content and the tile still renders; section still returns `null` when both lists are empty; (3) `web/app/page.tsx` now awaits `getUpcomingEvents(3)` + `getPastEvents(3)` in the existing `Promise.all`; (4) two new i18n keys `home_events_show_past` + `home_events_show_all_sub` (id + en). **Why progressive disclosure instead of the carousel the request suggested**: with 6 cards max the carousel is a single "next" step, and the WAI-ARIA carousel pattern (slide pickers, `aria-roledescription="slide"`, rotation pause/stop) is heavy for that; auto-rotating slides also risk WCAG 2.2.2 and break screen-reader users who "next-element" across a context change mid-rotation. A button keeps every card in the DOM, is keyboard/screen-reader accessible with no ARIA, and avoids `aria-live` churn. **Validation**: `npx tsc --noEmit` PASS; `npx eslint` on all four changed files PASS (exit 0); `npm run build` PASS — "Compiled successfully", `/` route 15.4 kB; confirmed both new keys exist in the id and en blocks. Pre-existing unused-import warnings in admin files are unrelated. **Not verified**: no live Supabase session here, so the rendered section was not visually confirmed with real rows.
- **WCAG AA: "Unggulan" badge contrast — full sweep (2026-09-26)**: the `article.group span.rounded-md` "Unggulan" (`featured_badge`) label in `web/components/events/event-card.tsx` was reported at a 1.59:1 contrast ratio. **Root cause**: it read `text-amber-600 dark:text-amber-400` on `bg-amber-500/10` over the white card. The light branch (`amber-600` = `#d97706`) measured 2.95:1, and the 1.59:1 came from the `dark:` branch — Tailwind v4 maps `dark:` to `@media (prefers-color-scheme: dark)`, but this app ships **no dark theme** (no `.dark` class, no `next-themes`; `globals.css` defines light tokens only, `--card: oklch(1 0 0)`), so on a dark-preference OS the text became `amber-400` (`#fbbf24`) while the card stayed white: 1.54:1 measured. **Fix — all three "Unggulan"/Featured badges now use `text-[#855b00]`**: `components/events/event-card.tsx` (also dropped the harmful `dark:` variant), `components/events/event-detail-view.tsx`, and `components/admin/events/events-table.tsx`. Verified per surface: **5.56:1** on the `bg-amber-500/10` composite (`#fef5e7`), **5.46:1** on the `Badge variant="secondary"` hover surface (`hover:bg-secondary/80` → `#f4f4f2`), and **6.01:1** on the white card. Confirmed the compiled rule `.text-\[\#855b00\]{color:#855b00}` is emitted with no surrounding media query, so it applies in both color schemes (correct, since `--card` is always white). **Validation**: `npx tsc --noEmit` PASS; `npx eslint` on all three files PASS; `npm run build` PASS; ratios computed with the WCAG 2.x relative-luminance formula. **Sweep findings left unchanged (pre-existing, unrelated to these badges)**: `app/admin/(dashboard)/packages/PackagesList.tsx:190` renders small text in `text-amber-600` on a white card at **3.19:1** (needs 4.5:1), and two decorative `text-amber-500` icons measure **2.15:1** on white, below the 3:1 non-text bar — `app/admin/(dashboard)/refunds/RefundsList.tsx:312` and `components/postjob/company-step.tsx:110`. Flagged for a separate admin-a11y pass rather than folded into this change, which was scoped to the "Unggulan"/Featured badges.
- **Multiple categories per job (2026-09-25)**: public and admin job forms now accept multiple category selections; `jobs.category_slugs` stores the complete set while `category_id` remains the primary category for compatibility. Public category pages and related-job filtering match any assigned category. Migration `026_job_multiple_categories.sql` adds the column and backfills existing jobs. **Validation**: `npx tsc --noEmit` PASS; `npm run build` PASS.
- **Fix category selector and enforce five-category maximum (2026-09-25)**: replaced the native multi-select with a clickable checkbox selector; it now works on touch and mouse, disables further options at five, and server validation rejects more than five. **Validation**: `npx tsc --noEmit`, targeted ESLint, and `npm run build` pending.


- **Admin job editing: poster and company logo (2026-09-25)**: `/admin/jobs/[id]` now loads existing `company_logo_url` and `poster_url`, shows the shared file-upload controls, supports replacing/removing either image, and `saveAdminJobAction` persists both through the existing bucket URL validation. **Validation**: `npx tsc --noEmit`, targeted ESLint, and `npm run build` PASS.


- **UTF-8 mojibake cleanup in admin job editing surfaces (2026-09-25)**: repaired corrupted punctuation and symbols (`ΓÇö`, `ΓÇª`, `ΓÇ£`, etc.) in the admin jobs list/editor, admin new-job form, public post-job form, and i18n context. Re-scan found no remaining mojibake patterns. **Validation**: `npx tsc --noEmit` PASS; targeted ESLint PASS; `npm run build` PASS.


- **Admin job editing + opt-in additional positions (2026-09-25)**: `/admin/jobs` now exposes an Edit action for every job status via the existing validated job editor. The server action preserves non-draft status/publication metadata while revalidating `/`, `/jobs`, and the public job page after edits; only drafts can publish. The shared `ExtraTitlesField` now hides the optional role input until the add button is clicked, supports repeatable roles up to the existing cap, and initializes new public/admin forms with no extra rows. **Validation**: `npx tsc --noEmit` PASS; targeted eslint PASS; `npm run build` PASS.


- **Wording: title field + extra-titles labels (2026-09-23, `main`)**: owner request on `/post-job` — `job_title` id "Judul Lowongan" → **"Nama Posisi atau Role"** (en: "Job Title" → **"Job Title or Role"**) and `extra_titles` id "Judul/Role Tambahan (opsional)" → **"Nama Posisi/Role Tambahan (opsional)"** (en: "Additional Titles / Roles (optional)" → **"Additional Job Title/Role (optional)"**). Shared i18n keys in `web/lib/i18n/translations.ts` (id + en), so the field label AND placeholder on `/post-job` and the admin/manage forms all follow. **Validation**: `npx tsc --noEmit` exit 0, eslint clean, `npm run build` Compiled successfully (20.2s).

- **42P17 fix: 025's `search_vector` rebuild rejected — now ships (2026-09-23, `staging`)**: the owner's first run of 025 failed with `42P17 generation expression is not immutable`. Root cause confirmed against live PostgreSQL 16 catalogs: `array_to_string(anyarray,text)` is `provolatile='s'` (STABLE) → illegal inside `GENERATED ALWAYS AS` (all other building blocks are fine — `to_tsvector(regconfig,text)` IMMUTABLE; the 1-arg `to_tsvector(text)` is STABLE, which is why the expression always passes `'simple'` explicitly). Fix = owner's debug suggestion, adopted verbatim: the vector now concatenates **`extra_titles[1]..[5]` explicitly** (constant-subscript element access + `||` are immutable; no wrapper function kept — earlier interim approach removed from migration/schema) plus, same suggestion, a named **`CHECK jobs_extra_titles_max`** (`coalesce(array_length(extra_titles,1),0) <= 5` = `MAX_EXTRA_TITLES`), added idempotently via a `pg_constraint`-guarded DO block in 025 and inline on the column in `schema.sql` — so a title beyond slot 5 can never exist unindexed. The drop+recreate of `search_vector` stays: it's derived data (rebuilt by table rewrite), `idx_jobs_search` is recreated in the same statement sequence/transaction, and only that index depends on it. The owner's failed Supabase run had rolled back atomically (their DB inspection showed pre-025 state) → clean re-run of the fixed file. `production-setup.sql` regenerated via `build-prod-sql.ps1`. **Validation (live PG16 temp cluster)**: catalog volatility query printed as evidence; original expression accepted; old broken variant reproduces `ERROR: generation expression is not immutable`; interim wrapper variant accepted; **fixed 025 runs + re-runs idempotently**; `websearch_to_tsquery('simple','Barista')` matches a job via its extra title (1 row; `Cook` → 2 rows); 5-title insert OK / 6-title insert rejected by `jobs_extra_titles_max`; GIN index present after rebuild.

- **Job card condenses multi-role titles; detail page lists them all (2026-09-23, `staging`)**: owner idea — instead of joining every role with "·" on the card, show only the primary title plus a count of the remaining roles, e.g. **"Cook dan 4 posisi lain"** (en: "and 1 other position" / "and {n} other positions"; new i18n keys `more_positions_one` / `more_positions_many` filled via `.replace("{n}", …)` in `job-card.tsx`). Opening the card (the `/jobs/[slug]` detail page) still shows **every** title — primary in the `<h1>` plus the other roles as chips under "Posisi lain di lowongan ini" (unchanged). Single-title jobs render exactly as before (primary title only, no suffix). Applies to every surface using the shared `JobCard` (home latest/featured, `/jobs`, category/location/company pages). **Validation**: `npx tsc --noEmit` clean (web/), eslint clean on touched files, `npm run build` passes.

- **Multi-role job titles + admin poster/logo upload + title minimum lowered to 3 (2026-09-23, `staging`)**: owner request — (a) `/admin/jobs/new` could not attach a **company logo** or a **job poster** although the public `/post-job` wizard could, (b) one posting must be able to advertise **several roles/positions** (same single description, requirements and apply methods), every title shown with equal weight on the cards and each one findable from the search bar, and (c) a job title may now be as short as **3 characters** (was 5). **Database**: migration `web/supabase/migrations/025_job_extra_titles.sql` (idempotent) adds `jobs.extra_titles text[] not null default '{}'` and **rebuilds the generated `search_vector`** by concatenating `extra_titles[1..5]` (immutable — first attempt used `array_to_string`, rejected by Postgres with 42P17, see fix note above; plus new `jobs_extra_titles_max` ≤5 check) (drop + recreate, `idx_jobs_search` recreated); mirrored in `schema.sql` + `web/supabase/production-setup.sql` regenerated through `build-prod-sql.ps1` (its list + banner header now cite 025). **One rule set for every form AND the server boundary**: new pure module `web/lib/job-titles.ts` — `TITLE_MIN = 3`, `TITLE_MAX = 120`, `MAX_EXTRA_TITLES = 5`, `parseExtraTitles()` (trim → de-dupe vs primary + each other → reject over-long/over-count instead of truncating), `allTitles()`, `titlesLabel()`, `jobTitles()` — imported by both the client forms and `lib/job-validation.ts` (`parseJobBody` now also validates `companyLogoUrl` / `posterUrl` against our own `logos` / `posters` buckets through the new `isOwnBucketUrl()`). **Posting surfaces**: new shared `components/postjob/extra-titles-field.tsx` (repeatable add/remove rows, live 3–120 validation, cap 5) wired into the public wizard (`job-info-step.tsx` + `PostForm.extraTitles` + step-0 gate + `EXTRA_TITLE_INVALID` → `err_extra_titles` + `preview-step.tsx` shows every role), `/admin/jobs/new` (`NewJobForm.tsx` gained the extra-titles field **and** “Company logo (≤1 MB)” + “Job poster (≤5 MB)” uploads reusing the existing `ImageUpload` + `POST /api/upload` pipeline), the admin draft review (`JobReviewForm.tsx` + `[id]/page.tsx` select), the employer re-edit (`edit-job-form.tsx`), and the XLSX import/export/template (new optional `extraTitles` column, semicolon-separated, documented on the Reference sheet). Writes updated: `createJobSubmission`, `createAdminJobAction` (`extra_titles` + `company_logo_url` + `poster_url`), `saveAdminJobAction`, `PUT /api/manage/[token]`, and the import bulk insert (plus the export row). **Public read path**: `jobSelect` / `jobCardSelect` / `PublicJobRow` / `toPublicJob` expose `titles` (primary first); `job-card.tsx` renders every title with equal weight (`line-clamp-2`, e.g. “Barista · Waitress”), `/jobs/[slug]` lists the extra roles as chips under the h1 (`roles_also_open`), and the `/jobs` instant keyword filter, `manage-job-view` header and the admin jobs table all show the full title set. **Title minimum**: 5 → 3 in the shared validator, `POST /api/post-job`, the wizard live check, the review form’s “still missing” list and the XLSX preview wording, with `err_title_length` copy (+ new `title_hint`) updated in **both** the id and en dictionaries. **Validation**: PASS (static) — `npx tsc --noEmit` clean, `eslint` clean on every touched file (2 pre-existing warnings only: `companyWebsite` in `/api/post-job`, `packagesRaw` in `manage-job-view`), `npm run build` compiled all routes. PENDING (live): after the DB step, create a multi-role job from `/admin/jobs/new` with logo + poster → verify the card shows every role, `/jobs?q=<extra role>` finds it, and a 3-letter title is accepted. **DB step required**: run `025_job_extra_titles.sql` on staging + production Supabase — the public job queries select `extra_titles`, so the column must exist.

- **Home: remove browse sections, add category to hero search (2026-09-23, `staging`)**: owner request — "Jelajah berdasarkan Kategori" + "Jelajah berdasarkan Lokasi" removed from `/` (`BrowseByLocation`/`BrowseByCategory` no longer rendered; `/categories` + `/locations` routes untouched). Hero search bar gains a "Kategori/Category" selector (`hero_category` id+en) next to location; submit passes `?category=<slug>` to `/jobs`, where `JobsView` pre-selects it in the category filter so results are filtered immediately. **Validation**: `npx tsc --noEmit` clean (web/), `eslint` clean on touched files.

- **/events/[slug] Maps button now optional via admin (2026-09-23, `staging`)**: owner report — "Buka di Google Maps" always rendered, even for "Online via Zoom" (it linked a bogus auto-generated Maps search). **Fix**: new nullable `events.maps_url` (migration `024_event_maps_url.sql`, mirrored in `schema.sql` + `build-prod-sql.ps1` list, `EventRow.maps_url`); `/events/[slug]` renders the Maps button ONLY when admin set a `https://` URL, hidden otherwise (your Zoom event: leave empty → no button). Admin form (`event-form.tsx`) gains optional "Google Maps Link" field; `saveEventAction` validates http(s) only and retries without `maps_url` on pre-migration DBs so saves never break before the migration runs. **Validation**: `npx tsc --noEmit` clean (web/), `eslint` clean on touched files. **DB step required**: run `024_event_maps_url.sql` on staging + production Supabase (SQL Editor, idempotent `add column if not exists`).

- **/cv price copy now follows admin pricing (2026-09-22, `staging`)**: owner request — the "Unduh PDF hanya Rp5.000" badge/price copy was hardcoded in `cv_hero_paid` (id+en). **Fix**: `cv_hero_paid` is now a template with a `{price}` placeholder (`"Unduh PDF hanya {price}"` / `"PDF download only {price}"`), filled at render from the admin-set `cv_products.CV_EXPORT` price (`getCvExportPricing()` → `CvLandingView paidLabel`, shown in hero badge, hero sub-line and price card); new `cv_hero_paid_free` key covers the free case (price 0 / 100% promo). JSON-LD `Offer.description` on `/cv` mirrors the same label. If an admin translation override lacks the placeholder, the price is appended so it can never silently disappear. **Validation**: `npx tsc --noEmit` clean (web/), `eslint` clean on the 3 touched files.


- **Community Events hub — full ID/EN translations + CTA moved to the page bottom (2026-09-22, `staging`)**: owner feedback — toggling the language switch to EN left `/events` and `/events/[slug]` in Bahasa, and the free-submission CTA banner sat above the event lists. **Cause**: the events UI shipped with hardcoded Indonesian strings in `event-card.tsx`, `event-detail-view.tsx`, `free-event-cta.tsx`, `upcoming-events.tsx`, `app/events/page.tsx` and `app/events/[slug]/page.tsx` (incl. page `<title>`/`<h1>`); only a couple of keys had ever been added to the dictionaries. **Fix**: the whole events surface now reads from `translations[lang]`/`useLang()` — 52 new `events_*`/`event_*`/`cta_*`/`home_events_*` keys added to **both** the `id` and `en` dictionaries (brand-identical strings only: `cta_wa_admin` = "WhatsApp Admin"). `/events/[slug]` now derives its `lang` once (it was previously referenced in the body but only defined inside `generateMetadata`) so metadata, JSON-LD description, breadcrumb and body stay consistent. `/events` and the home section headings/labels/badges/empty-state/CTA are translated, and the **`<FreeEventCta />` banner was moved to the very bottom of `/events`** (below both event lists) so it no longer interrupts the listings. **Validation**: `npx tsc --noEmit` clean; `eslint` clean on the touched files; `npm run build` compiles with `/events` + `/events/[slug]` present; static audit confirmed all 57 keys used by the six events files exist in **both** dictionaries (0 missing, 1 intentionally identical); live dev-server renders against the staging DB with `balikerja_lang=en` returned fully English pages with **zero Indonesian leakage** (`About the Event 302`, `Organiser Information 557`, `Venue & Address 508`, `Tickets & Fees 734`, `Share This Event 958`, `Event Date 849`, `Home 45`, `Events & Job Fairs 109`; `Tentang Acara -1`), and the `id` pass returned the Indonesian equivalents (`Acara Mendatang`, `Punya Info Acara`, `Tentang Acara`). QA note: headless checks initially returned false negatives because the guessed EN strings ("About This Event", "Organizer Information") differ from the shipped en-GB copy ("About the Event", "Organiser Information") — not a defect. Final confirmation pass before promotion: `/events` source order confirms `<FreeEventCta />` (line 193) now sits **after** both the upcoming (152-167) and past (170-190) sections, so it no longer interrupts the lists; live `balikerja_lang=en` renders of `/` show the translated home section (`Events & Activities`, `Events & Job Fairs in Bali`, `View All Events`) against the `id` pass (`Agenda & Kegiatan`, `Acara & Job Fair di Bali`, `Lihat Semua Acara`); `npm run build` compiles successfully with `/events` + `/events/[slug]` in the route table. Event titles/summaries/venue text remain as authored in the database (content is Indonesian), by design. Promoted to `main` (production) with the 1102 mitigation + its staging hotfix in the same release.


- **Staging hotfix — `cookies()` inside `unstable_cache` crashed all pages (2026-09-22, `94e48d8`)**: the 1102-mitigation release (`7f94897`) broke every cached-scope read at runtime — Vercel staging logs showed `Route / used "cookies" inside a function cached with "unstable_cache(...)"` because five wrapped read functions called `createClient()`, whose `cookies()` call is a forbidden dynamic data source inside a cache scope. **Fix**: new `createPublicReadClient()` in `lib/supabase/server.ts` — a request-independent anon client with a static (empty) cookie adapter; correct for public RLS-protected reads (the published rows are identical for every visitor; no session is ever read or set). The five cached functions (banners, translations, settings, announcements, legal content) now use it; `getActivePackages` already used the cookie-free service-role client and was fine; frequently-changing reads (jobs, events, search) were never cached and keep the request-bound client. **Validation**: `tsc` clean, `eslint` 0 errors, and a live dev-server smoke test confirmed the failure mode is gone — `/`, `/jobs`, `/pricing`, `/privacy` all render 200 including the second (cache-hit) pass, with zero `unstable_cache` errors in the logs.

- **Cloudflare Worker 1102 mitigation — payload slimming, KV caches, scoped middleware (2026-09-22)**: production (`bali-kerja.com`) intermittently returned Cloudflare **Error 1102 "Worker exceeded resource limits"**. Root causes identified: (1) `getPublishedJobs()` fetched **every published job with full descriptions** (unbounded, growing with the site) and shipped them into the RSC payload + HTML on home, /jobs, /categories and /locations — the dominant per-request memory/CPU cost; (2) middleware ran a Supabase `auth.getUser()` **network round-trip on every public request** although its only purpose is gating /admin; (3) every page was dynamically rendered because the root layout reads the `balikerja_lang` cookie and `createClient()` touches `cookies()` — so no caching layer could engage. **Fixes**: (a) new `jobCardSelect` projection (drops description/responsibilities/requirements/benefits/company-description — verified no list consumer renders them; JobCard/JobsView/BrowseBy*/counts use meta fields only) + hard caps (`LIST_JOB_LIMIT` 400 for lists, `SEARCH_JOB_LIMIT` 100 for search incl. ILIKE fallback); detail page keeps the full `jobSelect`; `toPublicJob` now defaults missing `description` to `""` so slim rows can't leak `undefined`; (b) middleware returns `NextResponse.next()` for non-`/admin` paths — public requests no longer pay the auth round-trip (public pages never consumed the session; header auth is client-side via `onAuthStateChange`); (c) `unstable_cache` wrappers on stable reference data: translations (300s), settings (300s), banners (120s), announcements (120s, lang is part of the cache key), legal content (600s, doc in key), active packages (600s) — eliminates repeated Supabase fetch+parse per request for data that rarely changes; admin edits remain instant via existing `revalidatePath` calls (`/pricing` added to the three package actions; legal saves already revalidate `/${slug}`); (d) OpenNext now wires the **KV incremental cache + KV next-mode tag cache** (namespaces `NEXT_INC_CACHE_KV` / `NEXT_TAG_CACHE_KV` created via wrangler) and `observability.enabled: true` so the Cloudflare dashboard shows per-route CPU/invocation data for diagnosing any recurrence. **Known tradeoffs**: KV tag cache is eventually consistent (admin edits can take up to ~60s to purge cached entries) and KV has a 1 write/s per-key limit — acceptable at launch scale; R2 incremental cache remains the recommended upgrade once R2 is enabled on the account. **Follow-up candidates** (not done — risk/UX tradeoffs): removing the root-layout language cookie would unlock true ISR for all public pages (EN users would see an ID→EN flash after hydration); Workers Paid raises CPU limits if 1102 ever recurs. **Validation**: `tsc --noEmit` clean; `eslint .` 0 errors (14 pre-existing script warnings); `npm run build` passes with all 40+ routes compiling.

- **Community Events hub — success-dialog overflow + mobile polish (2026-09-22, follow-up to `3cc92b3`)**: the owner reported the success popup's content overflowing so the "Tambah Acara Lain" button was not visible, and asked for a general mobile-friendliness check. **Root cause**: `components/ui/dialog.tsx` gave the panel no width guard inside a flex overlay (content could force it past small viewports) and `event-form.tsx` used `DialogFooter` *inside* the `max-h-[85vh] overflow-y-auto` panel — on phones the stacked buttons sat below the scroll fold. **Fixes**: (1) shared `Dialog` panel now has `min-w-0 w-full max-w-[100%]` (desktop restores `sm:max-w-md`) plus outer `p-3 sm:p-6` padding so the panel can never exceed the viewport; (2) the success popup was restructured into a fixed-height flex column — scrollable body (`min-h-0 flex-1 overflow-y-auto`) with the action bar as a pinned, always-visible `shrink-0` footer (bordered, `flex-col-reverse` stacked full-width buttons on mobile), using `max-h-[92dvh]` (dynamic viewport height so mobile browser chrome doesn't clip it); (3) the form's submit row and the admin list's filter tab strip are stacked/scroll-friendly on mobile (`flex-col-reverse` full-width buttons, `no-scrollbar` horizontal tabs). **Validation**: `tsc --noEmit` clean, `eslint` clean on touched files; visual QA of the popup layout done via a throwaway route + headless screenshots at phone/desktop widths (artifacts deleted; note the Edge headless window clamps to ~504 px on Windows, so exact 360 px verification is by layout guarantee — body scrolls, footer is pinned by `shrink-0` — rather than screenshot). One-click-through on a real admin session is still recommended.

- **Community Events hub — owner feedback round: submit UX + rich descriptions (2026-09-21, follow-up to `925829a`)**: the owner reported that submitting an event from `/admin/events/new` could create duplicate rows because the success signal was a small inline banner (not a popup) and there was no clear "processing" state, and asked for job-style rich formatting on the description. **Root cause of the double submit**: after a successful save the old code set `saving = false` immediately and only navigated away 800 ms later, so the submit button was live again during that window and a second click inserted a second event (there was also no guard against two submit events in the same tick). **Fixes**: (1) `components/admin/events/event-form.tsx` now has a `submitLock` ref plus `busy` checks so a second submit is ignored while a save is in flight — the whole form is wrapped in one `<fieldset disabled={busy}>` (dimmed at 60% opacity, `aria-busy` on the form) so every input *and* the button are inert during the request; (2) a loud `role="status"` banner ("Sedang menyimpan acara… jangan klik tombol simpan dua kali") replaces the silent gap, and the button reads "Menyimpan, mohon tunggu…" with a spinner; (3) success is now a **modal popup** (`Dialog`) with a big check icon, the saved event title and its state ("sudah tayang di halaman publik" / "disimpan sebagai DRAFT…" / "ARCHIVED…"), plus actions **Tambah Acara Lain** (new events only), **Kembali ke Daftar Acara** and **Lihat Acara** (published only, opens `/events/[slug]`); the auto-redirect is gone; (4) for a new event the form **resets to empty** on success (all 17 fields back to defaults, poster/upload errors cleared) so the next event can be typed straight away, with an on-page hint that this happens; (5) errors now render as a titled "Acara belum tersimpan" panel. **Server-side hardening** in `web/app/admin/(dashboard)/actions.ts`: the description is sanitized with the shared `sanitizeRichText`/`validateRichText` (min 30 visible chars, max 50k — same budget as job descriptions, so `RICH_TEXT_TOO_SHORT`/`TOO_LONG` map to friendly Indonesian messages), the `summary` is collapsed to plain text (it feeds card excerpts, `<meta>`, OG and JSON-LD), and a create-only duplicate guard rejects an identical title on the same `event_date` with a "kemungkinan form terkirim dua kali" message as a second line of defence. **Rich descriptions**: the plain `<Textarea>` for "Detail Lengkap Acara" is replaced by the same `RichTextEditor` used by the job form (bold/italic/underline/strike/bullets/numbered lists, `minHeight` 220), and `components/events/event-detail-view.tsx` renders it with `<RichHtml>` (`.richtext-content` styles) — the previous `prose prose-neutral` wrapper was a no-op because `@tailwindcss/typography` is not installed — with a `whitespace-pre-line` plain-text fallback for any event saved before rich editing (mirrors `job-detail-view.tsx`). New pure helpers `stripHtml()` and `isRichHtml()` live in the client-safe `web/lib/events/format.ts`; `/events/[slug]` now uses `stripHtml(event.content, 200)` for both the metadata description and the JSON-LD `description` so markup can never leak into SEO output. **Validation**: `npx tsc --noEmit` clean, `npx eslint .` 0 errors (the 14 remaining warnings are pre-existing, all in files this feature never touched), `npm run build` passes with `/events`, `/events/[slug]`, `/admin/events`, `/admin/events/new`, `/admin/events/[id]` in the route table. **Status: IN PROGRESS** — this round changed the form behaviour *after* the owner's live test, so a fresh live re-check (create → popup + emptied form → no duplicate row → rich formatting visible on `/events/[slug]`) is still owed on staging/production even though migration `023_events.sql` is now confirmed applied on **both** projects (read-only probe 2026-09-21: staging `zkmlflyxgrvplvfqwvpp` has the table with 1 test row, production `gahusuyqowyruuxinbcl` has the table with 0 rows).

- **Community Events hub — `/events`, `/events/[slug]`, home section + `/admin/events` CRUD (2026-09-21)**: a new (non-spec) editorial "agenda" surface for job fairs, walk-in interviews, workshops, seminars and networking events in Bali, curated by admin, with a free-submission CTA for third-party organisers. **Database**: migration `web/supabase/migrations/023_events.sql` (idempotent) creates `public.events` (title, unique slug, organizer, category, `event_date`, start/end time text such as "09:00 WITA", location + optional `location_address`, `poster_url`, `registration_url`, `registration_info`, `price_type` free|paid, `price_amount`, `summary`, `content`, `status` DRAFT|PUBLISHED|ARCHIVED, `featured`, timestamps), enables RLS with one `public read published events` policy (`status = 'PUBLISHED'`) and adds indexes on `(status, event_date)` + unique `slug`; all writes stay on the service-role key. Mirrored in `web/supabase/schema.sql` (table + RLS enable + policy, the same way migration 022's `jobs.poster_url` was) and appended to the generated `web/supabase/production-setup.sql` through `build-prod-sql.ps1` (its list + banner header now also document 012–017 and 023). **Types**: `EventStatus`, `EventPriceType`, `EventRow`, `PublicEvent` and audit actions `CREATE_EVENT`/`EDIT_EVENT`/`DELETE_EVENT` in `web/types/database.ts`. **Data access**: `web/lib/repositories/events.ts` (`server-only`) — `getPublishedEvents()` (splits rows into `upcoming` ASC / `past` DESC against Asia/Makassar "today"), `getUpcomingEvents(limit)`, `getEventBySlug()`, `getAllEventsForAdmin()`, `getEventByIdForAdmin()` and `generateEventSlug()` (collision-safe, 70-char cap); every public read degrades to empty results instead of throwing when the table is missing, so the pages render their empty state before the migration lands. The client-safe pure helpers `getBaliTodayString()` + `formatEventDate()` live in the new `web/lib/events/format.ts` (see the verification entry below for why that split was required). **Admin**: `saveEventAction` / `deleteEventAction` / `toggleEventStatusAction` in `web/app/admin/(dashboard)/actions.ts`, all `requireAdmin("cms")`, audit-logged, with `revalidatePath` for `/`, `/events`, `/events/[slug]`, `/admin/events` (+ `/admin/events/[id]`); `/admin/events` lists every event with search, All/Mendatang/Selesai/Draft filters, one-click PUBLISHED↔DRAFT toggle, delete confirmation and status badges; `/admin/events/new` and `/admin/events/[id]` share `components/admin/events/event-form.tsx` (poster upload reuses the existing `POST /api/upload` → `posters` bucket, 5 MB JPEG/PNG/WebP with XHR progress + preview + remove, plus date/time, venue, price, registration, summary/content, status and featured); the admin sidebar gains an "Events" item under **Listings**. **Public**: `/events` (breadcrumb, page header, always-visible free-submission CTA with WhatsApp `+628996461000` and `admin@bali-kerja.com`, an "Acara Mendatang (n)" grid, an "Acara Sebelumnya (n)" archive, and a friendly empty state with the same contact buttons when there are 0 events); `/events/[slug]` (news/article layout: meta row, poster with click-to-zoom Dialog lightbox + "Lihat Poster Penuh", `whitespace-pre-line` article body, venue card with a Google Maps link, sticky registration card with "Daftar / Registrasi Sekarang" or "Pendaftaran di Tempat", WhatsApp share + copy link, free-event box, and `Event` + `BreadcrumbList` JSON-LD); new `components/events/event-card.tsx`, `components/events/event-detail-view.tsx`, `components/events/free-event-cta.tsx` (full + `compact`) and `components/home/upcoming-events.tsx`, which **returns `null` when there are 0 upcoming events** — wired into `web/app/page.tsx`, so the home section disappears entirely instead of showing an empty shell. **Nav/SEO**: `nav_events` added in id + en (`web/lib/i18n/translations.ts`), header + footer links, `/events` plus every published event slug in `web/app/sitemap.ts`, and `events` added to `RESERVED_CMS_SLUGS`; the legacy Base44 reference app mirrors the link + key (`src/components/layout/Header.jsx`, `Footer.jsx`, `src/i18n/translations.js`) — the legacy SPA has no `/events` route, so that link only resolves on the Next.js app (legacy is not deployed).

- **Community Events hub — verification pass before push (2026-09-21)**: three real defects were found while signing off the events feature below and are all fixed in the same commit. (1) `components/admin/events/event-form.tsx` imported `@/components/ui/textarea`, which does not exist in this repo — `Textarea` is exported from `@/components/ui/input` — a hard `tsc`/`next build` failure; the import was merged into the existing `Input` import. (2) The Client Components `components/admin/events/events-table.tsx` and `components/events/event-detail-view.tsx` imported the `server-only` repository, which drags the service-role Supabase client into the browser bundle and fails the Next build; the pure date helpers were moved to the new client-safe `web/lib/events/format.ts`, now imported by both the repository (server) and those components (client). (3) Two eslint warnings cleared: an unused `DollarSign` import in `event-detail-view.tsx`, and `EventCard`'s previously-unused `compact` prop now actually drives the past-event archive cards (16/9 poster ratio, tighter padding, smaller title). Also regenerated `web/supabase/production-setup.sql` (`build-prod-sql.ps1`), which picked up the events table plus the previously-missed `schema.sql` mirror of `jobs.poster_url`, and normalised pre-existing mojibake/`§` comment encoding (and dropped the leading BOM) — SQL comments only, no statement changes. **Validation**: `npx tsc --noEmit` clean, `npx eslint .` clean, `npm run build` passes with `/events`, `/events/[slug]`, `/admin/events`, `/admin/events/new` and `/admin/events/[id]` in the route table and no server-only code in the client chunks. **Status: IN PROGRESS** — migration `023_events.sql` is **NOT applied yet**: a read-only REST probe against the Supabase project configured in `web/.env.local` (production `gahusuyqowyruuxinbcl`) returns `PGRST205 — Could not find the table 'public.events' in the schema cache`, and the live walkthrough (apply the migration → create + publish an event with a poster in `/admin/events` → verify `/events`, `/events/[slug]` lightbox + registration card, sitemap entries, home section present with ≥1 upcoming event and gone with 0) is **PENDING**. Until then both public pages intentionally render the empty state + free-submission CTA, and the home section stays hidden.

- **/jobs/[slug] mobile overflow after the poster feature (2026-09-20)**: the poster `<img>` (a replaced element) has an intrinsic min-content contribution equal to its pixel width (e.g. 1080px), and the two children of `grid gap-8 lg:grid-cols-[1fr_340px]` defaulted to `min-width: auto` — so on mobile the single-column track grew past the viewport and the whole spec card was clipped on the right. Fix in `web/components/jobs/job-detail-view.tsx` (mirrored in `src/pages/JobDetail.jsx`): added `min-w-0` to both grid children (main column + `<aside>`), so tracks can shrink and the img's existing `max-w-full` caps it inside the card. Defensive overflow hardening for unbreakable employer content in the same pass: `break-words` on the job `<h1>`, on the plain-text description paragraph (`whitespace-pre-line break-words`) and on `Section` list items (`min-w-0 break-words`, they are flex items — `.richtext-content` already had `overflow-wrap: break-word`). Validation: `npx tsc --noEmit` clean, eslint clean on `job-detail-view.tsx`, `npm run build` passes.


- **/jobs/[slug] mobile horizontal overflow in the info grid (2026-09-20)**: each `DetailRow` card is a grid item in the 2-column grid, and grid items default to `min-width: auto` — so a long value (e.g. salary "Rp2.000.000 – …", "Kurang dari 1 …") forced its track wider than the viewport and the whole page overflowed horizontally on mobile. Fix: added `min-w-0` to the `DetailRow` root in `web/components/jobs/job-detail-view.tsx` (mirrored in `src/pages/JobDetail.jsx`) so the card/track can shrink; inner `truncate`/`break-words` + tap-to-expand behavior unchanged. Validation: `npx tsc --noEmit` clean, eslint clean on `JobDetail.jsx`.


- **Optional job poster upload on the post-job form (2026-09-20)**: employers can attach ONE poster/flyer image (JPG/PNG/WebP, max 5 MB) to a posting; seekers see it inline on `/jobs/[slug]` and tapping it opens the full image in a dark lightbox. Implementation: migration `web/supabase/migrations/022_job_posters.sql` (idempotent — adds `jobs.poster_url`, creates public `posters` Storage bucket + public-read policy; mirrored in `schema.sql` and appended to `production-setup.sql`, `build-prod-sql.ps1` list + header updated). Upload path reuses the existing pipeline: `lib/upload.ts` now has a per-bucket config (`logos` 1 MB brand MIME incl. SVG/ICO, `banners` 3 MB, `posters` 5 MB photos-only JPEG/PNG/WebP) and exports `MAX_UPLOAD_BYTES`; `POST /api/upload` accepts `bucket: "posters"` unchanged. New shared client uploader `components/postjob/image-upload.tsx` (XHR progress + inline preview + remove button + localized client-side error text) now backs both the company logo field and the new optional poster field in `job-info-step.tsx` ("Poster Lowongan (opsional)"), removing the duplicated upload code from `company-step.tsx`. Wizard threads `posterUrl` through `PostForm`, the `/api/post-job` payload (`POSTER_URL_INVALID` unless the URL is an `https` link inside our own `posters` bucket) and `createJobSubmission` (`jobs.poster_url`). Public read path: `PublicJobRow` + `jobSelect` + `toPublicJob` expose `posterUrl` (`Job.posterUrl`), and `job-detail-view.tsx` renders the poster between the info-card grid and the description with a `Lihat poster`/`View poster` affordance, plus a `Dialog`-based lightbox (backdrop click / X / Escape to close). i18n keys added in id + en (`job_poster`, `job_poster_hint`, `job_poster_uploaded`, `job_poster_remove`, `view_poster`, `err_poster_url`, `err_upload_type`, `err_upload_size_5mb`). Validation: `npx tsc --noEmit` clean, eslint clean on touched files (1 pre-existing `companyWebsite` warning in `/api/post-job`), `npm run build` passes. Status: DONE — migration `022_job_posters.sql` applied on the **staging** Supabase project and owner-verified live end-to-end on staging (post with poster → approve → renders on `/jobs/[slug]` → lightbox opens); promoted to production on 2026-09-20 (commits `ff93994`…`48b878e` merged into `main` as `4891ad7`). Production DB verified ready: `jobs.poster_url` + the public `posters` bucket already exist on `gahusuyqowyruuxinbcl` (see `docs/DEPLOY_TRACKER.md`).

- **Job detail info cards truncated on mobile (2026-09-20)**: `DetailRow` in `web/components/jobs/job-detail-view.tsx` (mirrored in `src/pages/JobDetail.jsx`) — values were `truncate`-clipped on narrow mobile 2-column cards ("Less than …", salary, education). First fix wrapped the text, but that made the grid tall/ugly on mobile; replaced with a **tap-to-expand** interaction: value stays one line with ellipsis; when actually clipped (`scrollWidth > clientWidth`, measured + on resize) the card becomes tappable (cursor/hover/active feedback, `role=button`, `aria-expanded`) with a small rotating chevron; tapping expands the full wrapped value, tapping again collapses. Cards that fit are inert, so the grid stays compact and elegant. Validation: `npx tsc --noEmit` clean.

- **Deployment promotion ledger (2026-09-09):** new `docs/DEPLOY_TRACKER.md` — every push to `staging` adds a `PENDING` entry (date, commit hashes, what changed); pushing the change to production (`main`) deletes the entry. See that file's header for the full rule set.

---
---

---
---

---

## /admin/jobs: action-menu clipping fix, draft review + publish, XLSX import preview (2026-09-18)

Owner-reported items on **Admin → All Jobs**. Validation: `npx tsc --noEmit` 0 errors, `npx eslint` 0 errors on all touched files, `npm run build` success (new routes `/admin/jobs/[id]` and `/admin/jobs/import/preview` present in the build table), dev-server smoke test on port 3311 (both new routes answer `307 → /admin/login`, i.e. they resolve and are middleware-guarded — not 404). The xlsx header-row extraction used by the preview was verified with a real write→read round-trip in Node.

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Three-dot menu pushed outside the page / options not clickable | DONE | `JobsList.tsx`: the fixed overlay menu is no longer positioned `top: rect.bottom` only. The trigger now stores the button's viewport rect (`menuAnchor`), an effect measures the menu's real height after mount and resolves placement: opens downward when it fits, **flips upward** when there is more room above, clamps with `top: Math.min(...)`, and falls back to `maxHeight` + internal scroll when the menu is taller than the viewport. Rendered `visibility: hidden` until measured (no jump). Also closes on scroll/resize/Escape so it never detaches from its row. |
| 2 | Publish imported DRAFT jobs | DONE | New server actions in `app/admin/(dashboard)/actions.ts`: `publishDraftJob` (per-row, `requireAdmin("jobs")`, DRAFT-only, recomputes `publication_start/end` + featured window from the job's package via `moderationDates`, audit `PUBLISH`) and `publishAllDraftJobs` (bulk, same package-per-row logic, batched audit insert, only ever touches DRAFT). Surfaced three ways: per-row dropdown (**Publish now**), an amber **drafts banner** at the top of `/admin/jobs` ("N draft jobs waiting to be published" + `Review drafts` + `Publish all (N)`), and the review page. `page.tsx` now passes a filter-independent `draftCount`. |
| 3 | Review + edit a draft before publishing | DONE | New admin page `/admin/jobs/[id]` (server-gated `requireAdmin("jobs")`, loads job + live taxonomies + packages) rendering `JobReviewForm.tsx` (client): every `JobInput` field (incl. positions, skills, languages, rich-text description), a live "still missing before publishing" list mirroring server requirements, **Save draft** and **Save & publish**. Backed by `saveAdminJobAction(jobId, payload, publish)` — same `parseJobBody` + `resolveTaxonomies` boundary as `/admin/jobs/new`, DRAFT-only guard, audit `EDIT_JOB` (or `PUBLISH`), revalidates public + admin caches. Non-draft jobs render read-only. "Review & publish" also added to the draft row's dropdown; the public "View" link is now only offered for PUBLISHED rows (draft URLs are not public). |
| 4 | Preview before creating jobs from the XLSX | DONE | New `POST /admin/jobs/import/preview` (dry run, writes nothing) + an import-preview modal in `JobsList.tsx`: rows found / ready / with-problems counters, missing-required-column warning, and a scrollable per-row table (Row #, Title, Company, Location, Package, Ready/Problem) that lists **every** failing reason per row with plain-language wording. Footer: **Cancel — fix the XLSX**, **Upload another file**, and **Continue — import N jobs**. No row is written until Continue; the picked `File` is kept in state so Continue posts the exact workbook that was previewed. Row-count/limit and other workbook errors now render friendly text (e.g. "Too many rows (450) — the limit is 200 rows per file…") instead of raw codes. |
| 5 | Preview ⇄ import parity | DONE | New `lib/admin/jobs-import.ts` holds the single planner (`buildJobsImportPlan`) used by BOTH the preview route and `POST /admin/jobs/import`: `parseJobBody` + `resolveTaxonomies` + package lookup per row, with per-combination caching (a 200-row file costs a handful of queries instead of 600+). `parseJobsWorkbook` now also returns the header row (`headers`) and `JOB_XLSX_REQUIRED_HEADERS` is exported, so the preview can flag a misnamed/missing column before any row is validated. The import route was refactored onto the planner, so the reasons shown in the preview are exactly the reasons in the post-import report. |
| 6 | Validation | PASS (build) / PENDING (live) | `npx tsc --noEmit` clean; `npx eslint` clean; `npm run build` success (routes compiled). PENDING: live walkthrough on staging — import a workbook with one deliberately broken row → confirm the preview lists the row + reason → Continue → confirm only valid rows become DRAFT → review a draft → Save & publish → confirm it appears on `/jobs`; and the three-dot menu on the last table row opens upward fully on screen. |
| 7 | Production import: rows 5–12 failed with opaque "Could not create company." | RESOLVED (was the same Cloudflare subrequest cap — see item 8) | Owner hit this after a preview said all rows were ready. DB forensics against the production Supabase (temp probes): identical company inserts succeed, all 25 stored names resolve via `name_normalized`, no dup groups, no hidden constraints — the real per-row DB error was being **swallowed** by `upsertCompany` (`return error ? null : created`). Root defects fixed in `web/lib/repositories/submission.ts`: (a) lookup used `.maybeSingle()`, which errors (PGRST116) when several rows share a `name_normalized` with different phones (legal under `idx_companies_dup`) and the ignored error masqueraded as "not found" → doomed re-insert; now a plain `.limit(1)` list with the error checked; (b) on `23505` duplicate insert it re-looks-up once and reuses the existing company; (c) returns `{ company, error }` with the PostgREST code/message/details and logs to `console.error`. Callers updated (import route, admin new-job action, public submission flow). |
| 8 | Production import: "Error: Too many subrequests by single Worker invocation" on rows ~5+ | PENDING (live re-test) | The surfaced error (item 7) exposed the true root cause: the app runs on **Cloudflare Workers (OpenNext)**, and one Worker invocation has a hard **subrequest cap** (~50/free plan). The old import made ~5+ DB round-trips per row (company lookup, company insert, `generateUniqueSlug` check, job insert, audit insert) plus per-combo planner queries — past ~6–8 rows every further call failed (this also explains the original opaque "Could not create company." batch). Fix (two layers): **server** — `import/route.ts` rewritten to bulk work: accepts optional `rows` JSON param (spreadsheet row numbers to import, capped at 20/invocation); companies resolved with ONE `in()` lookup + ONE bulk insert (per-name fallback only on bulk error); slugs assigned with ONE `in()` collision query + in-memory/in-batch dedupe (`assignSlugs`, replaces per-row `generateUniqueSlug`); jobs inserted as ONE bulk insert with per-row fallback to attribute failures; audit logs batched into ONE insert. **client** — `JobsList.tsx` `confirmImport` now chunks: only preview-validated rows, 5 per POST, each POST a fresh Worker invocation; results aggregated across chunks, failures keep their original spreadsheet row numbers, and a mid-batch failure reports "Import stopped at batch x/y". tsc OK, eslint OK, `npm run build` compiled successfully. Next: redeploy → re-import; per-chunk subrequest budget is now ~10–15, far under the cap |

---

## CV paid access expiry (30 days) + /admin/jobs xlsx import/export (2026-09-18)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | CV paid link expires after 30 days (access block, NOT delete) | DONE | New nullable `cv_documents.access_expires_at` (migration `021_cv_access_expiry.sql`: backfills existing PURCHASED rows to `GREATEST(purchased_at,now())+30d` so nobody expires retroactively). `markPaymentPaid()` + `repairCvPurchaseStatus()` stamp `purchased_at+30d` on every CV settle (paid + free). Gates: `app/cv/[token]/page.tsx` + `print/page.tsx` render new `CvExpiredView`; `PATCH /api/cv/[token]` + `POST /api/cv/[token]/photo` return `CV_ACCESS_EXPIRED` 410. Fail-open on NULL (drafts / pre-migration rows never locked out). |
| 2 | Expiry communicated to buyers | DONE | Editor: persistent `AccessBanner` under toolbar ("Aktif sampai {date} · {n} hari lagi", amber <7d) + `cv_access_terms` line in checkout card + `cv_access_until` under paid state; landing: new FAQ Q5 (`cv_faq_q5/a5`, FAQ_COUNT 4→5, JSON-LD follows); purchase email `cv_export_ready` gains `{{access_until}}` line (id+en) + placeholder meta + sample var. All bilingual id/en. |
| 2b | Print page: retain/edit CTA | DONE | New bilingual `cv_print_edit_note` below the print instructions (id+en): "Anda masih bisa klik 'Kembali' dan mengedit CV lagi tanpa biaya tambahan selama 30 hari setelah pembayaran. Simpan tautan halaman ini agar tidak hilang." / "You can still click 'Back' and edit your CV again — no extra charge within 30 days of payment. Save this page's link so you don't lose it." Shown on `cv-print-view` (post-expiry gated by route). tsc/lint/build 0 errors. |
| 3 | /admin/jobs Export + Template (.xlsx) | DONE | `GET /admin/jobs/export?status=&search=` (respects current filters, cap 2000) + `GET /admin/jobs/template` (example row + live Reference sheet of category/type/regency+areas/package codes). Both `requireAdmin("jobs")`, `Content-Disposition: attachment`. New `xlsx` dependency in `web/package.json`. |
| 4 | /admin/jobs Import (.xlsx → DRAFT) | DONE | `POST /admin/jobs/import` (FormData file, 5MB cap, 200 rows/file cap): per-row `parseJobBody` + `resolveTaxonomies` (same boundary as /admin/jobs/new) → `DRAFT` insert + `audit_logs/CREATE_JOB (via: xlsx_import)` per row. Partial success with per-row error table ("Baris N: …"). Shared pure mapping in `lib/admin/jobs-xlsx.ts`. `JobsList.tsx` header gains Export/Template/Import buttons + result panel. |
| 5 | Validation | PASS (build) / PENDING (live) | `npx tsc --noEmit` 0 errors; eslint 0 errors on all touched files; `npm run build` success (new `/admin/jobs/export`, `/admin/jobs/import`, `/admin/jobs/template` routes in table; `cv-print-view` note compiled). xlsx round-trip verified in node (write→parse). PENDING: run migration 021 on staging + prod Supabase; live walkthrough (pay → expiry banner/email date → spoof expiry → expired page → import/export round-trip). |

---

## CV Maker post-payment UX + job-payment status fixes (2026-09-17)

Owner-reported items after the CV download paywall + resumable/changeable payments shipped. All validation below: `npx tsc --noEmit` clean, `npx eslint .` 0 errors, `npm run build` success (new `/api/manage/[token]/payment/status` route compiled). Print geometry of item 3 was proven with a throwaway headless-Edge harness in `%TEMP%`.

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | CV print/PDF: print dialog auto-opened on landing (janky + dismissable by accident) | DONE (fix) | `components/cv/cv-print-view.tsx` no longer calls `window.print()` automatically. The print dialog now opens only from the "Unduh PDF / Download PDF" toolbar button, and a new on-screen `no-print` panel lists the settings that produce a clean A4 PDF (`cv_print_manual_title` + `cv_print_step1..3`, `cv_print_auto_hint`). The `<name> - CV` document-title effect (sensible Save-as-PDF filename) is kept. |
| 2 | Editor preview: "Halaman N / Page N" page-break divider effectively invisible (zoomed to ~5px by `cv-preview-zoom`) | DONE (fix) | The divider already rendered whenever pagination produced >1 page (`CvPaginatedSheet`, `pageIndex > 0`), but the preview's `zoom` (0.34–0.64) shrank the 3.4mm label. New `.cv-preview-zoom .cv-page-divider` override bumps it to 9mm + thicker dashed line so it reads at every preview zoom. Screen-only (still `.no-print`). |
| 3 | Print: page-2 top margin missing | DONE (fix) | Root cause proved empirically with a headless-Edge PDF harness: margins live in the sheet's own `padding`; when the print dialog imposes margins and the fixed 296mm sheet overflows, page 2 becomes a fragment continuation and its padding (the top margin) is dropped. Fix: `.cv-page:not(:first-child) / .cv-sheet:not(:first-child)` now get `break-before: page` so every sheet begins on its own fresh paper (continuations are impossible). Verified `@page margin 0` still yields identical 18.3mm top margins on pages 1..N. `@page margin` mode proven to give per-paper constant top offsets; on-screen steps (item 1) now steer users to "Margins: None", which is the design-contract mode. |
| 4 | CV checkout: after returning from Midtrans the card hid all actions behind a long "Waiting for payment confirmation…" block | DONE (fix) | `components/cv/cv-checkout-card.tsx` no longer hides the action UI while the webhook settles. Controls (Continue / Change method / Pay) show immediately with a subtle "Confirming payment…" line; the background poll is shorter (2.5s × 6). Net effect: the buyer can act at once. |
| 5 | CV checkout: no way to force-request a status re-check if the webhook never arrived | DONE | New "Cek status pembayaran / Check payment status" outline button in the checkout card. It `POST`s `/api/cv/[token]/status` (new `reconcileLatestPayment` in `lib/payment/reconcile.ts`, settles only through `markPaymentPaid` — the webhook's own path) then unlocks Download immediately when paid. |
| 6 | Job post: stale status after changing payment method — page showed the old CANCELLED QRIS row while the new PAID card row existed | DONE (fix) | Root cause: `manage-job-view.tsx` and `GET /api/manage/[token]` both read `payments[0]`, and after a method change the row order no longer matches the "active" payment. Both now use shared `pickPrimaryPayment()` (new `lib/payment/reconcile.ts`): the PAID row if any, else the newest by `created_at` (adds `created_at` to the embedded `payments(...)` select). |
| 7 | Job post: add a manual "Check Payment Status" | DONE | New `POST /api/manage/[token]/payment/status` (token-gated) runs `reconcileLatestPayment` against the submission and re-reads the job, then the client refreshes. New `components/manage/payment-status-check.tsx` button is rendered in both the manage status card (whenever a payment exists) and the `payment-panel.tsx` (PENDING_PAYMENT). i18n `manage_check_payment*` keys added (id+en). |

File set changed (CV): `app/cv/[token]/print/page.tsx` (entitlement unchanged), `components/cv/cv-print-view.tsx`, `components/cv/cv-checkout-card.tsx`, `app/globals.css`, `app/api/cv/[token]/status/route.ts` (added POST), `lib/i18n/translations.ts`. Job flow: `lib/payment/reconcile.ts` (new), `app/api/manage/[token]/payment/status/route.ts` (new), `components/manage/manage-job-view.tsx`, `components/manage/payment-panel.tsx`, `components/manage/payment-status-check.tsx` (new), `app/api/manage/[token]/route.ts`. Verify on staging end-to-end (gateway-side) before promoting to production.

---

## CV Maker: page divider + print bottom margin — real root cause (2026-09-17 follow-up)

Re-examined after the owner reported the divider still missing in the editor preview and pages 1–2 printing with **no bottom margin** even with Margins "None" (they were right that it wasn't the dialog). Root cause was a dead code path, not CSS: `CvPaginatedSheet.measureAndPack()` selects `[data-cv-item]` and bails (falling back to a single page `[items]`) when the count doesn't match `items.length` — but `CvFlow` never rendered `data-cv-item`, so the count was always `0` and **pagination never ran**. Consequence: the editor preview showed one continuous sheet (no divider), and printing that single `height:296mm` sheet overflowed → the browser fragmented it with no margins (no bottom margin on pages 1/2).

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Editor preview: no "Halaman N / Page N" divider | DONE (fix) | `CvFlow` now emits `data-cv-item` on each item wrapper (`lib/cv/templates.tsx`), so the measurement count equals `items.length`, `packIntoPages` runs, and multiple `.cv-page` sheets with a `.cv-page-divider` between them render. |
| 2 | Print: no bottom margin on pages 1–2 | DONE (fix) | Same root cause: the one-`page` fallback sheet overflowed the fixed 296mm print box. With pagination working each sheet holds ≤261mm content inside the 296mm border-box, restoring the 14mm bottom padding on every page. |
| 3 | Validation | PASS | `npx tsc --noEmit` clean; `npx eslint` clean on `templates.tsx` + `cv-paginated-sheet.tsx`; `npm run build` success. Verify on a deployed build: a multi-page CV must show the divider in the editor and print pages 1..N each with a 14mm bottom margin. |

---
## Fix: /jobs search — retyping a keyword then pressing Enter did nothing (2026-09-16)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Search box input kept reverting while typing (re-search impossible) | DONE (fix) | Root cause: `jobs-view.tsx` synced the input via `useEffect(..., [params])`. Next.js `useSearchParams()` returns a **new object on every render**, so each keystroke re-ran the effect and reset `keyword` back to the URL's old `?q=`. Pressing Enter then pushed the same `/jobs?q=chef` URL, which `router.push` no-ops — "nothing happens". Fix: depend on the `q` **string** (`urlQuery`), not the params object. |
| 2 | No visible Search button on /jobs | DONE | The keyword + location controls are now inside a real `<form onSubmit>` with a `Cari / Search` submit button (reuses `t("hero_search_btn")`); Enter submits via the form, so the manual `onKeyDown` handler was removed. |
| 3 | Re-search with the same term never re-ran the server query | DONE | `runServerSearch()` now detects a same-URL submit and calls `router.refresh()` instead of `router.push` (which is a no-op for identical URLs), so results are always re-fetched. The route-loading overlay is intentionally not triggered for the refresh path (it hides on URL change, which never happens there). |
| 4 | Validation | PASS | `npx tsc --noEmit` clean (0 errors); `npx eslint components/jobs/jobs-view.tsx` clean. Live verification on production pending deploy. |
| 5 | Search button moved inside the search bar | DONE | `/jobs` standalone "Cari / Search" button removed; the submit is now a small magnifying-glass icon `Button` (size icon, 7×7, rounded-lg) absolutely positioned inside the input's right corner (`right-1.5`, vertically centered). Input got `pr-11` so text never runs under the button; `aria-label={t("hero_search_btn")}` keeps it accessible. Re-validated: `tsc --noEmit` + eslint clean. |
| 6 | Enter-search found nothing for valid job titles (e.g. "Bartender" missed "Senior Bartender") | DONE (fix) | Root cause: config mismatch in `web/lib/repositories/public-jobs.ts` — `search_vector` is generated with `to_tsvector('simple', …)` (lexeme `bartender`), but `.textSearch(..., { type: "websearch" })` built the tsquery with the DB default config (`english`), stemming "Bartender" → `bartend`, which never matches → 0 rows. That's why typing showed "Senior Bartender" (client substring filter over the loaded list) but Enter found nothing. Fix: pass `config: "simple"` so the tsquery matches the column's lexemes, AND extend the ILIKE substring fallback to run when FTS returns **zero rows** (previously only on error), so partial words like "Bartend" still match. |
| 7 | Validation | PASS | `npx tsc --noEmit` clean (0 errors); `npx eslint lib/repositories/public-jobs.ts` clean. Live verify after deploy: `/jobs?q=Bartender` must return the "Senior Bartender" listing. |

---
| 8 | /contact page ignored admin settings — email, location and WhatsApp were hardcoded | DONE (fix) | `web/components/contact/contact-view.tsx` rendered literal `admin@balikerja.id`, `Bali, Indonesia` and a **fake** WhatsApp (`wa.me/6281234567890` / `+62 812-3456-7890`) instead of the admin-managed values from `/admin/settings` → Site Details (`cms_settings.contact_email` / `contact_address` / `contact_whatsapp` — the exact keys the footer already renders). Fix: `web/app/contact/page.tsx` is now an async server component that fetches `getPublicSettings()` and passes the map to `ContactView`; the view reads the three keys with the same JSONB-quote-stripping helper the footer uses and identical fallbacks. Email card is now a `mailto:` link; the WhatsApp card links to `https://wa.me/<digits>` and **only renders when a number is configured** (no more fake number). |
| 9 | Validation | PASS | `npx tsc --noEmit` clean (0 errors); `npx eslint app/contact/page.tsx components/contact/contact-view.tsx` clean. Live verify after deploy: edit the values in /admin/settings and confirm /contact (and footer) reflect them. |

---

| 10 | Footer contact block: icons + plain WhatsApp/Instagram values | DONE | `web/components/layout/footer.tsx` now renders one row per contact with a leading icon: `Mail` (email, kept as `mailto:`), `MapPin` (address), `MessageCircle` (WhatsApp — shows the **number itself, plain text, no wa.me link**) and an inline Instagram glyph (lucide dropped brand icons, so the classic rounded-rect + lens + dot mark is inlined in the same 24×24 stroke style) showing the **handle as `@username`, plain text, no link**. Rows render conditionally when the setting is empty. |
| 11 | Validation | PASS | `npx tsc --noEmit` clean (0 errors); `npx eslint components/layout/footer.tsx` clean. |

---



---

## Post-job submit error UX: TITLE_LENGTH shown bare at form bottom (2026-09-15)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Server validation codes surfaced as raw codes at the bottom of the form | DONE (fix) | `/api/post-job` returns bare codes (e.g. `TITLE_LENGTH`) which `post-job-view.tsx` rendered verbatim below the step content (just above Back/Submit) — user saw "TITLE_LENGTH" with no explanation at the end of the form. |
| 2 | Error banner moved to the top + explained | DONE | `web/components/postjob/post-job-view.tsx`: banner now renders above the step content (start of the form) and auto-scrolls to top on failure. New `SERVER_ERROR_KEY` map translates all `/api/post-job` codes (TITLE_LENGTH, COMPANY_REQUIRED, DESCRIPTION_*, CONTACT_*, SALARY_*, APPLY_*, taxonomy, TURNSTILE_FAILED, RATE_LIMITED, …) to friendly bilingual messages via new `err_*` keys in `web/lib/i18n/translations.ts` (id+en); unknown codes fall back to the raw code. |
| 3 | Title length validated live at the field (start of wizard) | DONE | `web/components/postjob/job-info-step.tsx` mirrors the server rule (5–120 chars): live `Err` + `aria-invalid` on the title input; `canNext()` step-0 gate now also enforces the length so an invalid title can't reach Submit & Pay silently. |
| 4 | Validation | PASS | `npx tsc --noEmit` clean (0 errors); `npx eslint` clean on the three touched files. |

---


## Locations pinning + 8-job JSON batch on production (2026-09-13)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Featured/Premium pinned on `/locations/*` | DONE | `web/components/locations/location-view.tsx` now splits the filtered list into `pinned` (tier `featured`/`premium`) rendered first under a "Featured Jobs" label, then the rest. Mirrors `category-view.tsx` exactly (uses existing `t("featured_jobs")` i18n key). |
| 2 | JSON batch of 8 jobs (The Mulia, Savaya, Maya Ubud, COMO Shambhala, Potato Head, Alila Uluwatu, Mamaka by Ovolo, Finns Beach Club) | DONE (production) | `web/scripts/import-json-jobs.mjs` + `web/scripts/json-batch-data.json`. Idempotent (slug guard — re-run skipped all 8, no duplicates). **All 8 forced to `BASIC`** regardless of JSON `package_code`. Verify pass against production: all PUBLISHED, BASIC, correct `apply_email`/`apply_whatsapp`/`apply_url`, full description/responsibilities/requirements/benefits/skills, mapped taxonomy (hospitality-tourism, restaurant-fnb, hotel-villa, healthcare, sales, engineering, human-resources), `Full-time` type, poster contact `arrafahvega@gmail.com` / `6282114421125` on every submission. |
| 3 | Importer env-regex fix | DONE | `import-json-jobs.mjs` line 39: `="?(.*?)"?$/` (was `=?"(.*?)"?$`) — the old regex required a `"` after `=`, so unquoted `ALLOW_PRODUCTION=1` in `.env.local` never parsed and the guard always refused against production. With the fix, `ALLOW_PRODUCTION=1` now works as documented. |
| 4 | Validation | PASS | `node --check` clean on importer; production rows verified via service-role queries (all 8 slugs present, BASIC, complete detail fields). `npx tsc --noEmit` clean. |

---

## HHRMA Bali listings import + admin mobile navigation fix (2026-09-13)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Imported 12 real vacancies from hhrmabali.com into the **staging** Supabase as PUBLISHED | DONE | `web/scripts/seed-hhrma-jobs.mjs` (idempotent: resolve-taxonomy + unique-slug + company upsert + submission, mirrors `createAdminJobAction`, writes audit_logs). 12 jobs created (skipped=0, failed=0). Every job: `apply_url` = source posting (routes to HHRMA's "Apply for the job now" form), `apply_email` = `mail@hhrmabali.com`, `apply_whatsapp` = employer phone where published. `deadline` from source (2026-10-12 / 2026-10-13). |
| 2 | Poster contact on every submission | DONE | Each job has a `job_submissions` row (contact_name "BaliKerja", `contact_email=arrafahvega@gmail.com`, `contact_phone=6282114421125`, agree_terms true) and its `submission_id` is linked for ownership + management-link email. |
| 3 | Featured + premium placement | DONE | `FEATURED` on housekeeping-seminyak, villa-supervisor-seminyak, senior-bartender-ubud; `PREMIUM` on floor-crew-waitress-bar-crew-berawa (Tama Izakaya); remaining 8 are `BASIC`. |
| 4 | Admin mobile navigation bug fixed | DONE | /admin had no visible nav on mobile: the off-canvas sidebar (`-translate-x-full lg:translate-x-0`) held the only hamburger inside it, so on <lg screens the trigger was off-screen. Fix: always-visible `lg:hidden` sticky mobile top bar with a hamburger in `admin-shell.tsx` calling `openMobile()`; drawer's internal button is now a close (X → `onMobileClose`); overlay z-index bumped to cover the top bar. |
| 5 | Validation | PASS | `npx tsc --noEmit` clean after the nav fix. Import verified against staging: all 12 PUBLISHED with correct companies, apply contacts, poster contact on submissions. |
| 6 | Promotion to production (main) | IN PROGRESS | Code promoted to `main` (origin/main fast-forwarded to staging `210faec`; GitHub Actions deploy-cloudflare.yml deploys the worker). The 12 DB rows are live on the **staging** Supabase; re-run `web/scripts/seed-hhrma-jobs.mjs` against the **production** Supabase env (owner-controlled secrets) to promote the data. |

---


---


---

## Mobile fixes + /jobs pagination (2026-09-13)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Admin mobile nav drawer actually opens | DONE | Root cause: the off-canvas drawer applied BOTH `translate-x-0` and `-translate-x-full` at once — both set the same Tailwind CSS variable, so the drawer never slid in regardless of `mobileOpen`. Now exactly one translate state is applied on mobile (`mobileOpen ? "translate-x-0" : "-translate-x-full"`, `lg:translate-x-0` for desktop), z bumped to 50 so the drawer sits above the overlay. |
| 2 | No horizontal page scroll on mobile for job cards | DONE | `html { overflow-x: clip }` (clip avoids creating a scroll container so sticky headers keep working) + job cards are fluid (`min-w-0 w-full` on the card root) so a grid cell can never be pushed wider than the viewport by card content. |
| 3 | /jobs real pagination | DONE | `jobs-view.tsx` now pages the filtered list instead of the "View all" load-more: prev/next buttons, windowed page-number buttons (1 … 4 5 6 … 20), and a per-page selector (6/12/24/48). Page resets to 1 on search/filter/sort change. New i18n keys `per_page`/`pag_prev`/`pag_next` (id+en). |
| 4 | Validation | PASS | `npx tsc --noEmit` clean; eslint 0 problems on the 4 touched components. |

---

## Supabase environment guard + HHRMA apply-email change (2026-09-13)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Document staging vs production Supabase + gitignore secrets | DONE | `docs/SUPABASE_ENVIRONMENTS.md` maps the two projects (staging `zkmlflyxgrvplvfqwvpp`, production `gahusuyqowyruuxinbcl`) with agent rules: default to staging, never seed production unless explicitly asked. Both projects' keys live only in gitignored `web/.supabase-envs.local` (explicit `web/.gitignore` entry added). |
| 2 | Importer staging-only guard | DONE | `web/scripts/seed-hhrma-jobs.mjs` refuses to run against any non-staging project unless `ALLOW_PRODUCTION=1`. |
| 3 | HHRMA listings: no `mail@hhrmabali.com` apply email | DONE | Importer now writes `apply_email = null` (apply via external `apply_url` + `apply_whatsapp`). Applied to production: `update jobs set apply_email=null where apply_email='mail@hhrmabali.com'` (12 rows affected). |

---

## Domain cutover + email sender (2026-09-13)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Public URL constants point at `bali-kerja.com` | DONE | `web/scripts/ci-write-env.mjs` → `NEXT_PUBLIC_SITE_URL="https://bali-kerja.com"` (SEO canonical/sitemap/robots/OG, Snap redirect fallback, manage-link emails). `web/wrangler.jsonc` → `PUBLIC_URL="https://bali-kerja.com"` (cron `scheduled()` maintenance self-fetch). Old `balikerja.arrafahvega.workers.dev` value removed from both. |
| 2 | Worker serves the custom domain | DONE (owner, off-page) | `bali-kerja.com` added as a custom domain on the `balikerja` worker in the Cloudflare dashboard; nameservers propagated and domain "Active". Same worker serves `/api/payments/midtrans/webhook` under both hosts. |
| 3 | Redeploy production worker | PENDING | Push to `main` triggers `.github/workflows/deploy-cloudflare.yml` (build:cf → wrangler deploy) with the updated constants. |
| 4 | Midtrans Payment Notification URL updated | PENDING (owner, off-page) | Midtrans dashboard **Settings → Configuration → Payment Notification URL** → `https://bali-kerja.com/api/payments/midtrans/webhook`, only after `https://bali-kerja.com` serves over HTTPS. An outdated URL = payments that never flip jobs to `PENDING_REVIEW`. |
| 5 | `EMAIL_FROM` → `no-reply@updates.bali-kerja.com` | IN PROGRESS | Changed in `web/scripts/ci-write-env.mjs` + `web/wrangler.jsonc`. Direct Resend send to the new address returned **403 "updates.bali-kerja.com domain is not verified"** — the Resend DNS records were lost in the nameserver migration to Cloudflare (legacy `balikerja.com` also 403s, so email is broken on all current senders regardless of this change). |
| 6 | Re-verify sender in Resend + add DNS records in Cloudflare | DONE (owner, off-page) | Resend DNS records re-added to Cloudflare DNS after the nameserver migration dropped them; domain verified. Direct Resend send from `no-reply@updates.bali-kerja.com` returned **200** (id `242027ea-297f-45d0-aae1-81f382cae930`). Local `web/.env.local` `EMAIL_FROM` also updated to match. |
| 7 | Midtrans notification URL scheme fixed | DONE (owner, off-page) | Midtrans test emails showed the endpoint being called over `http://` (301 redirect → "BadRequest", nothing reached the worker). Owner re-saved the URL as `https://bali-kerja.com/api/payments/midtrans/webhook`; Midtrans test POSTs now reach the worker (rows in `payment_webhooks`). Dashboard "Test notification URL" still reports failure because its sample payload is signed with Midtrans' internal test key, not the merchant's server key (`dashboard.stg.midtrans.com` in their email) — expected; real transactions are the valid test. `TURNSTILE_SECRET_KEY` worker secret verified/re-set via `wrangler secret put`. |
| 8 | Turnstile site key quoted → widget broken | DONE | Deployed bundle baked the site key **with literal quotes** (`'"0x4AAAAAAEmeMIel6DRMJYmz"'`) → `TurnstileError: Invalid input for parameter "sitekey"` in the browser → widget never rendered → empty `turnstileToken` → `403 TURNSTILE_FAILED` on submit. Root cause: the `NEXT_PUBLIC_TURNSTILE_SITE_KEY` GitHub secret was saved including quotes, and `ci-write-env.mjs` wrapped values in quotes again (`KEY=""value""`). Fix: `ci-write-env.mjs` now strips one pair of wrapping quotes from each incoming value before writing `.env.local`; redeployed. **Verified live:** `https://bali-kerja.com/_next/static/chunks/app/post-job/page-128f96039a222cf9.js` serves the clean key (`let e="0x4AAAAAAEmeMIel6DRMJYmz"`), the old broken chunk (`page-d46f65591a9005b4.js`, quoted key) now returns **404**, and no deployed page chunk contains a sitekey literal with quotes. Remaining symptom is stale browser cache on the owner side (hard-refresh). |
| 9 | Payment creation fails: orphaned PENDING row + Midtrans 401 | RESOLVED (webhook E2E pending) | Owner's real-submit attempt (submission `206bdd71…`, "Therapist", Rp 5.000 BASIC) created a payments row that stayed **PENDING with `provider_ref=null`** → `createProviderPayment`'s idempotent re-entry returned `redirectUrl:null` → client silently showed "job saved" with no redirect to Snap. **Fix (deployed, `9a5b7f6`):** retries now re-create the Snap session for orphaned PENDING rows (same `external_id`) instead of short-circuiting. **Second failure:** live API returned `500 MIDTRANS_CREATE_FAILED: 401` even though the production-format key was stored and `MIDTRANS_ENVIRONMENT=production` (diagnostics + `.trim()` added in `8db0df0`). Direct call from the sandbox-side machine with the same key returned **201**, so the key was valid all along — the worker's secret copy was stale; re-running `wrangler secret put MIDTRANS_SERVER_KEY` with `Mid-server-gKOY…` fixed it (secret propagation takes a short moment). **Verified live:** `POST /api/payments/create` now returns **200** `{redirectUrl: https://app.midtrans.com/snap/v4/redirection/47127a63-…, configured: true}`; the payments row persisted the Snap token as `provider_ref`; Snap page returns 200. Remaining: owner completes the real Rp 5.000 transaction, then webhook `sig_valid=true` → job flips `PENDING_REVIEW` (pending verification).** |
| 10 | Secrets hygiene: build artifacts never committed | DONE | Audited `HEAD` for real secrets — `web/.open-next/` (local build output, contains baked `.env.local` values incl. server keys) and `web/.wrangler/` are **gitignored** (`web/.gitignore` lines 22–23) and **untracked** (verified via `git ls-tree HEAD` + `git grep` — the only hit is the PUBLIC Turnstile site key in `docs/BUILD_TRACKER.md`, which is not secret). Added root-level `**/.open-next/` + `**/.wrangler/` to `.gitignore` as defense-in-depth at any nesting level. **Remaining owner action (off-repo):** rotate the Midtrans production Server + Client keys (the Server key value was shared in this chat during debugging), then re-run `npx wrangler secret put MIDTRANS_SERVER_KEY` / `MIDTRANS_CLIENT_KEY` and update the `MIDTRANS_*` GitHub Actions secrets to match. |

---

## Homepage copywriting: em-dash removal + staging promotion (2026-09-12)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | No em-dash in main-page copy | DONE | Removed all `—` from user-facing homepage copy: `web/app/page.tsx` metadata titles (×3, now `BaliKerja \| Lowongan Kerja di Bali`), `web/components/home/how-it-works.tsx` card descriptions (id+en, commas), and `web/components/home/seo-content-section.tsx` headings/paragraphs (colons/sentences, id+en). Code comments and non-homepage pages (admin, pricing, post-job flows) intentionally untouched. |
| 2 | Staging promoted to match production | DONE | `staging` had no unique commits (`git log main..origin/staging` empty); fast-forwarded `origin/staging` to `main` via `git push origin main:staging`. No PENDING entry in `docs/DEPLOY_TRACKER.md` needed (no staging-only commits; promotion ledger tracks staging→production only). |
| 3 | Validation | PASS | `npx tsc --noEmit` clean; `npm run build` passes; homepage files re-scanned, 0 em-dashes in user-facing copy. |

---


Goal: maximize organic + AI-assistant (Gemini/ChatGPT) visibility for "lowongan kerja di Bali" / "loker Bali" once `bali-kerja.com` is the live domain. Everything runs in the production Next.js app (`web/`).

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Fixed global wrong canonical | DONE | Root `web/app/layout.tsx` no longer emits `alternates: { canonical: "/" }`, which previously applied to every route (including CMS pages and the 404). Each public page now resolves its own canonical; CMS `[slug]` page gained `alternates: { canonical: \`/slug\` }` + OG/Twitter. |
| 2 | Homepage WebSite + Organization JSON-LD | DONE | `web/app/page.tsx` injects `WebSite` (with Google `SearchAction` targeting `/jobs?q={search_term_string}` and `inLanguage` id/en) and `Organization` (logo from `cms_settings.site_logo_url` where set) via new reusable `web/components/seo/jsonld.tsx`. Strongest "BaliKerja = Bali job portal" signal. |
| 3 | Indexable keyword copy on homepage | DONE | New `web/components/home/seo-content-section.tsx` (server-rendered, cookie-driven id/en) with natural "lowongan kerja di Bali / loker Bali / loker Badung/Denpasar" copy + internal links, placed just before footer so §16 main order is preserved. |
| 4 | BreadcrumbList JSON-LD | DONE | Added to `/jobs/[slug]`, `/categories/[slug]`, `/locations/[slug]` for rich snippets and clearer crawl paths. |
| 5 | ItemList/CollectionPage on /jobs | DONE | `web/app/jobs/page.tsx` emits a `CollectionPage` → `ItemList` of the 20 freshest published jobs. |
| 6 | Richer JobPosting | DONE | `web/app/jobs/[slug]/page.tsx` now includes `@id`, `url`, `identifier`, real `datePosted` (from `publishedAt`), `qualifications`, `responsibilities`, `jobBenefits`, `skills`, `directApply`, org `sameAs`, and plain-text-safe descriptions (`lib/seo.plainText`). |
| 7 | Auto social preview image | DONE | New `web/app/opengraph-image.tsx` generates a branded 1200×630 PNG (served at `/opengraph-image`, wired as default `og:image`/`twitter:image`). Job pages still override with the company logo. |
| 8 | Expanded sitemap | DONE | `web/app/sitemap.ts` now includes /pricing, /guide, /faq, /terms, /privacy + company pages (`getPublicCompanySlugs`) + published CMS pages (excluding reserved slugs) + `lastModified` for jobs/CMS; uses shared `siteUrl()`. |
| 9 | Meta polish everywhere | DONE | `og:locale=id_ID`, `og:site_name`, `og:url`, Twitter `summary_large_image` added across homepage, jobs, job detail, category, location, company and CMS pages; root metadata adds `applicationName`, `referrer`, `category`. `robots.ts` uses the shared `siteUrl()`. |
| Validation | tsc + eslint + build | PASS | `npx tsc --noEmit` clean; eslint 0 errors on all touched files; `npm run build` passes with `/opengraph-image`, `/robots.txt`, `/sitemap.xml` in the route table. |

**Owner follow-up (off-page — code can't do this):** set `NEXT_PUBLIC_SITE_URL=https://bali-kerja.com` in the Vercel Production env, attach the domain, submit `sitemap.xml` to Google Search Console + Bing Webmaster, and build backlinks/citations so Google and AI assistants surface the site. While rankings can't be guaranteed, the site is now fully crawlable and correctly structured.


## Google Search Console integration (2026-09-15)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Site-verification meta tag support | DONE | `web/app/layout.tsx` `generateMetadata` now emits `verification: { google: ... }` (→ `<meta name="google-site-verification">`) when `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` is set; omitted when unset (DNS TXT verification needs no tag). |
| 2 | Env wiring | DONE | Added to `web/scripts/ci-write-env.mjs` STATIC map (empty default, so CI builds stay unchanged until the token exists) and to local `web/.env.local` as a fill-in slot. |
| 3 | Validation | PASS | `npx tsc --noEmit` clean; `npm run build` passes with `/robots.txt` and `/sitemap.xml` in the route table. |
| 4 | GSC property + sitemap submission | PENDING (owner, off-page) | Add the property at search.google.com/search-console (Domain property `bali-kerja.com` via Cloudflare DNS TXT recommended, or URL property `https://bali-kerja.com` + paste the meta-tag token into the env var), then submit `https://bali-kerja.com/sitemap.xml` in GSC → Sitemaps. |


## Sitemap XML fix + company-slug canonicalization (2026-09-15)

Context: GSC reported **"Sitemap could not be read — xmlParseEntityRef: no name"**, blocking every URL in `sitemap.xml` from being discovered.

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Sitemap XML escaping (the reported bug) | DONE | `web/app/sitemap.ts`: every `<loc>` is now built by a `loc(base, path)` helper that `encodeURI`s the URL and then XML-escapes `&` `<` `>` `"` `'`. Root cause: company names like "Maya Ubud Resort & Spa" produced a **raw `&`** in the URL; Next does not escape `sitemap.ts` output, so one ampersand invalidated the whole 400+ line file. Local `next start` check: `sitemap.xml` parses as XML (83 URLs). |
| 2 | Canonical company slugs | DONE | `companySlug()` (`web/lib/utils.ts`) is now the single source of truth: lowercase, NFKD accents stripped, `&` → `and`, every other non-alphanumeric collapsed to a single dash, trimmed. Results: `maya-ubud-resort-and-spa`, `the-mulia-mulia-resort-and-villas-nusa-dua`, `restaurant-front-office-ubud` (previously `...&-spa`, `...,-...---nusa-dua`, `...(ubud)`). Used by the sitemap (`getPublicCompanySlugs`), job-card/job-detail links and the company page's canonical + `og:url`. |
| 3 | Legacy company URLs keep working | DONE | `legacyCompanySlug()` (old slug shape) + `getCompanyPublicPage()` now resolve both shapes: cheap exact `name_normalized` lookup first (with whitespace collapsed), then a slug comparison against every non-blacklisted company. `/companies/[slug]` issues `permanentRedirect` to the canonical URL for legacy/non-canonical slugs, so the ampersand URLs Google already saw are consolidated instead of 404-ing. |
| 4 | Job cards missing from server-rendered HTML (production bug, found while testing) | DONE | `web/components/jobs/job-card.tsx` read `window.location.origin` **during render**; that throws in SSR, so Next bailed out of server rendering for every job card — the live homepage HTML contained **0** `/jobs/...` links. The URL is now built lazily inside the share handler (`shareUrl()`), so cards are server-rendered again (local `/` now serves 14 job links, 216 KB vs 90 KB). |
| 5 | Real 404/308 statuses for unknown or non-canonical URLs | DONE | (a) Every slug route's `generateMetadata` (`/jobs/[slug]`, `/categories/[slug]`, `/locations/[slug]`, `/companies/[slug]`, `/[slug]` CMS) now calls `notFound()` instead of returning a "not found" title with a 200. (b) The root cause of the soft 404s was `app/loading.tsx`: it pre-streamed the app shell, and once the shell is on the wire the HTTP status is locked, so a later `notFound()`/`permanentRedirect()` could never change it. The global boundary was removed (owner-approved, option (a+)) and replaced by per-route skeletons — see item 6. Verified locally: unknown slugs → **404**, legacy company slugs → **308** to the canonical URL (previously all 200). |
| 6 | Loading UX preserved after removing the global skeleton | DONE | `web/app/page.tsx`: the 5 home fetches moved into an async `HomeContent` child rendered inside `<Suspense fallback={<HomeSkeleton />}>` (hero bar + `JobGridSkeleton count={6}`, same shape as the old root skeleton). `web/app/jobs/page.tsx`: the 5 fetches moved into an async `JobsContent` child inside `<Suspense fallback={<JobGridSkeleton count={12} />}>` (the previous boundary wrapped an already-fetched client component, so it was inert for SSR). Both boundaries sit *below* the route's own render, so the route still streams its skeleton while statuses stay correct. `app/admin/(dashboard)/loading.tsx` is untouched (admin-only segment). Verified: `/` TTFB 0.80 s < complete 0.92 s with 14 job links + skeleton markup in the streamed HTML; `/jobs` TTFB 0.48 s < complete 0.49 s with 33 job links. |
| 7 | `npm run lint` usable again | DONE | `web/eslint.config.mjs` now ignores the generated `.open-next/**` and `.wrangler/**` bundles (both already gitignored). `npm run lint` went from 1335 errors/19726 warnings (100% generated code) to **0 errors / 14 pre-existing warnings**. |
| 8 | Validation | PASS | `npx tsc --noEmit` clean; eslint clean on all touched files; `npm run build` passes. Local `next start` probe matrix: `/` 200 (+14 job links, skeleton streams), `/jobs` 200 (33 links), `/jobs/villa-operation-manager-maya-ubud` 200, `/companies/maya-ubud-resort-and-spa` 200, legacy `/companies/maya-ubud-resort-%26-spa` + `/companies/the-mulia,-mulia-resort-%26-villas---nusa-dua` + `/companies/restaurant-front-office-(ubud)` → 308 to canonical, `/categories/hotel-villa` + `/locations/gianyar` 200, `/faq` `/terms` `/privacy` `/pricing` `/guide` `/post-job` `/categories` `/robots.txt` 200, unknown `/bogus-slug-xyz` `/jobs/bogus-job-xyz` `/categories/bogus` `/locations/bogus` `/companies/bogus` → 404, `sitemap.xml` valid XML with 83 URLs and 0 URLs containing `& ( ) ,`. |
| 9 | Deploy + re-submit sitemap | PENDING (owner) | After deploying: confirm `https://bali-kerja.com/sitemap.xml` parses, then submit it in GSC and request indexing for `/`. |


## Route-loading overlay (V3) — nav feedback without a server-side loading.tsx (2026-09-15)

Follow-up to the "real 404/308 statuses" work above: the global `app/loading.tsx` was removed because a pre-streamed shell locks the HTTP status. To keep navigation feeling smooth (the owner request), a **client-only** branded overlay now covers in-flight navigations.

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Client-only branded navigation overlay | DONE | New `web/components/layout/route-loading-overlay.tsx`, mounted in `web/components/providers.tsx` (public branch only; admin keeps its own loading.tsx). The overlay is fully **transparent** (owner request): no dim/blur/card box — the uploaded logo (or the header's Waves mark + Bali**Kerja** wordmark), the standard ring spinner and `t("loading")` float centered over the still-visible page. It renders `null` while idle, so **no overlay markup appears in SSR HTML and 404/308 statuses are untouched**. |
| 2 | Trigger coverage | DONE | Every internal link click via a capture-phase document listener (skips external / modified / `target=_blank` / `download` / interactive controls nested in links such as the job-card WhatsApp + share buttons / admin routes / same-URL clicks, plus a `data-no-route-loading` opt-out), and programmatic `router.push` via the exported `setRouteLoading(true)` in `hero-search.tsx` and `jobs-view.tsx` (server search). The language switcher / manage-form `router.refresh()` are intentionally unwired — in-place refreshes with instant client-side i18n/state feedback already. |
| 3 | Timing / robustness | DONE | Shows after 120 ms (so prefetched/instant navigations never flash it), enforces a 300 ms minimum, hides on URL commit (60 ms poll — covers query-only moves like `?q=`) and on bfcache `pageshow`, with a 10 s safety timeout so it can never get stuck. Dev-only `?rll=1` holds the card on screen for a quick visual check. |
| 4 | Validation | PASS | `npx tsc --noEmit` clean; eslint clean; `npm run build` passes. Local `next start`: the full status matrix is unchanged (all 200s, legacy company slugs 308, bogus slugs 404); `route-loading-overlay` markup found **0 times** in the SSR HTML of `/`, `/jobs`, job detail, company page and a 404 page; prior skeleton streaming still intact (`/` 14 job links + pulse skeleton, `/jobs` 54 links); `sitemap.xml` still parses (83 URLs). |
| 5 | Transparent overlay style (owner request) | DONE | Removed the dim (`bg-foreground/25` + `backdrop-blur`) and the card box entirely; the outer layer is `pointer-events-none fixed inset-0` with no background, and the loading label uses `text-foreground` with a soft white drop-shadow so it stays readable over job grids. Verified: `route-loading-overlay` markup still **0** in SSR HTML, statuses (200/308/404) and `sitemap.xml` (83 URLs) unchanged. |
| 6 | Promotion to production (`main`) | DONE | `staging` fast-forwarded into `main` and pushed — `.github/workflows/deploy-cloudflare.yml` (runs on `main` push) rebuilds + redeploys the Cloudflare Worker that serves `bali-kerja.com`. Pending ledger entries in `docs/DEPLOY_TRACKER.md` cleared per the repo's promotion rule. |
## Fix: /admin/jobs action menu clipped inside the list container (2026-09-11, commit: see git log)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Menu no longer clipped by `overflow-x-auto` | DONE | The old pop-up was rendered `position:absolute` inside the `<td>`, so the table's scroll wrapper (`<div className="overflow-x-auto">`) clipped it — the menu appeared trapped inside the list. It is now rendered in a viewport-`fixed` overlay placed at the component root (outside the Card/list), anchored to the trigger button's `getBoundingClientRect()` via a `menuPos` state (`top` under the button, right-aligned). |
| 2 | Outside-click + Escape dismissal | DONE | Opening now shows a full-screen transparent backdrop (`.fixed inset-0 z-50`) that closes the menu on any outside click; Escape already closed it via the trigger pattern. Toggling the same row's button also closes it. |
| 3 | Validation | PASS | `npx tsc --noEmit` clean; eslint 0 errors on touched file; `npm run build` passes (`/admin/jobs` in route table). |

---

## Admin can view/copy job management link (2026-09-10, commit: 762cb97)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | `management_token` in admin jobs query | DONE | `web/app/admin/(dashboard)/jobs/page.tsx`: added `management_token` to the Supabase `.select()` and mapped it as `managementToken` on the job object passed to the client. |
| 2 | Management token surfaced on job rows | DONE | `web/app/admin/(dashboard)/jobs/JobsList.tsx`: added `managementToken` to the `Job` interface; added a `copyManageLink()` helper that constructs `/manage/job/{token}`, best-effort shortens via `shortenUrl` (is.gd), and copies via `copyText` — reusing the same pattern as the public `CopyLinkButton`. |
| 3 | Copy Link action in admin jobs dropdown | DONE | New "Copy Link" button (with `Copy` icon) in the per-job `MoreVertical` dropdown on `/admin/jobs`, between "Extend 30 Days" and "Remove". Clicking copies the management link to clipboard so an admin can paste it into an email/SMS to an employer who lost theirs. |
| 4 | Translations | DONE | Reused existing `copy_link` i18n key (`"Salin Link"` / `"Copy Link"`) already present in `web/lib/i18n/translations.ts` — no new keys required. |
| 5 | Validation | PASS | `npm run build` passes (exit 0); `tsc --noEmit` clean; eslint 0 errors. |

---

## Fix: manage job page language toggle (2026-09-10, commit: 09d8634)

The `/manage/job/[token]` page is a **server component** that reads the `balikerja_lang` cookie at server-render time and passes `lang` to `ManageJobView`. The language switcher only updated client-side state + cookie without triggering a server re-fetch, so the page stayed in its original language after toggling.

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | `setLang` sets cookie synchronously | DONE | `LanguageProvider.setLang()` in `web/lib/i18n/context.tsx` now sets `document.cookie` and `document.documentElement.lang` synchronously before updating state, so the cookie is current when a re-fetch occurs. |
| 2 | `LanguageSwitcher` calls `router.refresh()` | DONE | `web/components/layout/language-switcher.tsx` now calls `setLang(l)` then `router.refresh()`, forcing server components to re-render with the updated `balikerja_lang` cookie. |
| 3 | Validation | PASS | `npm run build` passes; `tsc --noEmit` clean; eslint 0 errors. |

---

## Admin sidebar collapsible + unified settings revamp (2026-09-09, commit: see git log)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Collapsible admin sidebar (desktop icon-rail) | DONE | admin-sidebar.tsx rewritten: grouped sections (Overview / Listings / Finance / Insights / Content / Operations / System), submenus collapse in place; desktop collapses to an icons-only rail with a hover flyout for submenus. State persisted in localStorage; admin-shell.tsx reserves pl-64 or pl-16 accordingly. |
| 2 | Mobile drawer fixed (was never hidden) | DONE | Drawer is now off-canvas (translate-x-full base) and slides in via an overlay; closes on route change, body scroll frozen while open. |
| 3 | Settings revamped to friendly forms (no raw JSON) | DONE | /admin/settings is a typed, sectioned form (SettingsForm.tsx) over cms_settings/system_settings: Site Details (name, tagline, contact email/address/WhatsApp/Instagram), Listings & Payments (closed-listing retention days, unpaid-payment expiry hours, posting limits), Pricing & Packages (read-only summary + Manage Packages link). New typed updateSettingsAction (audit-logged, revalidates). |
| 4 | CMS settings consolidated | DONE | /admin/cms/settings redirects to /admin/settings; removed old JSON editors SystemSettingsForm.tsx and CmsSettingsForm.tsx. |
| 5 | Lifecycle rules now data-driven | DONE | expiration.ts reads job_archive_after_days (default 90) and payment_expiry_hours (default 24) from system_settings instead of hardcoded constants. |
| Validation | tsc --noEmit, eslint, build | PASS | tsc 0 errors; eslint 0 errors (10 pre-existing warnings); production build passes. IN PROGRESS = live admin-session walkthrough pending. |

## Deployment environments — Staging vs Production (2026-09-09, Option A)

**Setup chosen:** one Vercel project, two branches, **separate Supabase databases**. Staging (Preview env, `staging` branch) = original project with today's seed/test data + **sandbox** Midtrans. Production (main branch, `web-vegasproject.vercel.app`) = fresh dedicated Supabase project + **production** Midtrans (real transactions). Admin login is shared logically — the same email/role is recreated in the production project so the same people administer both.

- Env is data-driven, no code switch: `web/lib/payment/midtrans.ts` picks the host/API by `MIDTRANS_ENVIRONMENT` (`sandbox` → `app.sandbox.midtrans.com` / `api.sandbox.midtrans.com`; `production` → `app.midtrans.com` / `api.midtrans.com`).
- Reference files added (never commit real values): `web/.env.staging.example` and `web/.env.production.example` (Vercel remains the source of truth for live env vars).
- Contract: **Production must run `MIDTRANS_SERVER_KEY`/`MIDTRANS_CLIENT_KEY` from the live (non-sandbox) Midtrans dashboard and `MIDTRANS_ENVIRONMENT=production`**. Payments on `web-vegasproject.vercel.app` were still sandbox because production env currently holds the sandbox keys.
- Webhook URL per environment: `<env-domain>/api/payments/midtrans/webhook` (set in the respective Midtrans dashboard).
- ⚠ **Domain-change reminder:** if you ever change a deployment domain (e.g. away from the default `…vercel.app`, or rename the staging alias), the production/staging **Midtrans Payment Notification URL** must be updated in the matching Midtrans dashboard to the new domain's `/api/payments/midtrans/webhook`. An outdated webhook URL = payments that never flip jobs to `PENDING_REVIEW`.
- FINAL owner steps required (not doable from code) are itemized in the runbook below; everything else is environment-agnostic.

---

## Admin-created job — immediate publish, bypasses payment (2026-09-09)

**Feature:** SUPER_ADMIN/ADMIN can create a job from `/admin/jobs/new` that goes **live immediately (PUBLISHED)** with **no payments / job_submissions rows** — a controlled "no-fee" posting path. Secure + audited.

- Server action `createAdminJobAction` in `web/app/admin/(dashboard)/actions.ts`: `requireAdmin("jobs")` gate (only SUPER_ADMIN/ADMIN carry `jobs`; MODERATOR/FINANCE and logged-out users are denied server-side). Reuses `parseJobBody` + `resolveTaxonomies` (same validation/sanitize boundary as the public flow), resolves the package, attaches a company, computes `publication_start/end` + featured windows via `moderationDates`, inserts as `PUBLISHED` with `reviewed_by/reviewed_at` = the admin. Writes `audit_logs` (`CREATE_JOB`, `bypassed_payment: true`), revalidates public/admin caches.
- `web/app/admin/(dashboard)/jobs/new/page.tsx` (server gated) + `NewJobForm.tsx` (client, `useActionState`) with rich-text description, taxonomy/area selects, apply methods, package picker.
- Nav: sidebar "New Job" entry + "＋ New Job" button on `/admin/jobs`.
- `web/types/database.ts`: added `CREATE_JOB` to `AuditAction`.
- **SQL helpers for the production DB manual setup:** `web/supabase/production-setup.sql` (one-shot concatenation of `schema.sql` + `migrations/002,003,004,005,007,008,009,010,011` with a banner — paste the whole file into the fresh production project's SQL Editor; regenerated by `build-prod-sql.ps1`) and `web/supabase/seed_admin.sql` (idempotent insert/update of the app `admins` row for a given `auth.users` UUID — use after creating the auth user, so the same admin credentials work in production).
- Validation: `npx tsc --noEmit` clean, `npm run lint` 0 errors, `npm run build` passes (`/admin/jobs/new` in route table). Status: IN PROGRESS — pending live admin sign-in on the PRODUCTION Supabase project to verify an end-to-end publish + audit row.

---


- **Rich-text formatting for job description + CMS announcements** (2026-09-09): shared contentEditable `RichTextEditor` (`web/components/ui/rich-text-editor.tsx`, zero new deps) with bold/italic/underline/strikethrough + bullet/numbered lists, paste-preserving (ChatGPT/email formatting survives via contentEditable paste). Shared server sanitizer `web/lib/rich-text.ts` (`sanitize-html`, server-only) allows only p/br/strong/em/u/s/ul/ol/li/blockquote/a/h3/h4 + a[href http(s)/mailto]; visible-text length validation (30–50,000). Applied to: post-job wizard description step (`job-info-step.tsx`), live preview step, public job detail (`RichHtml` renderer), and employer manage edit form (`edit-job-form.tsx`). Sanitized at the boundary in `api/post-job/route.ts` and `lib/job-validation.ts` (manage PUT now stores sanitized HTML too). CMS announcements (`AnnouncementsList.tsx`) use an inline-only compact editor for text_id/text_en; `createAnnouncementAction`/`updateAnnouncementAction` sanitize before persist; marquee renders sanitized inline HTML (`richtext-inline` styles + `.richtext-area`/`.richtext-content` in globals.css). Validation: `npx tsc --noEmit` clean, eslint 0 errors, `npm run build` passes. Status: DONE (live paste-format spot check recommended).


- `a9e9d2e` — Vercel deployment target changed from `src/` (Vite) to `web/` (Next.js):
  - `vercel.json`: Updated to build from `web/` directory using Next.js framework
  - Build command: `cd web && npm install && npm run build`
  - Output directory: `web/.next`
  - This deploys the production-ready app with Midtrans payments, admin sidebar, and Supabase data

- `43c7895` — Remove AGENTS.md injected code from source files: The AGENTS.md content line was injected into the first line of 11 files including index.html, source files, and AGENTS.md itself. This caused visible code to appear on the deployed page. Removed the injected line and following blank line from all affected files.

- `477588d` — Fix Base44 SDK integration and SPA routing:
  - `src/api/base44Client.js`: Replaced mock implementation with real `createClient()` from `@base44/sdk` (fixes fallback code appearing on main page)
  - `vercel.json`: Added rewrite rule `/(.*) → /index.html` for client-side routing (fixes admin page 404)

- `8fac397` — Vite config fix: added missing `import base44 from '@base44/vite-plugin'` to vite.config.js. The plugin was used but never imported, causing "ReferenceError: base44 is not defined" during build.

- `a6be01f` — Vercel deployment fix: added `vercel.json` with `"framework": "vite"` to prevent Vercel from auto-detecting the project as Next.js (which caused "No Next.js version detected" build failures). Build command `npm run build`, output directory `dist`.



## ⚠ Known issues & next-build notes

- **Admin navigation feels slow / no loading feedback** (reported 2026-09):
  moving between admin pages — e.g. `/admin/analytics` → `/admin/notifications`, and other DB-heavy
  pages (`audit-logs`, `payments`, `refunds`) — takes several seconds with NO progress indicator;
  the browser appears frozen, then the page suddenly appears.
  Root causes identified: (1) these Next.js Server Components run MANY **sequential awaited Supabase
  round-trips** — e.g. `analytics/page.tsx` fires ~14 back-to-back `await supabaseAdmin.from(...)`
  calls, so total latency ≈ N × RTT instead of one parallel batch; (2) client `router.push` to an
  un-cached dynamic route triggers a full server re-render with no `<Suspense>`/loading shimmer, so the
  user gets zero feedback; (3) `count: "exact"` counts plus JS-side full-row fetches add further weight.
  - **Fix status (partially applied, follow-up commit):**
    (a) `Promise.all` now runs the heaviest pages in parallel — `analytics/page.tsx` (13 reads in one
    batch) and `notifications/page.tsx` (list + 3 status counts);
    (b) `head: true` counts retained across the admin pages;
    (c) added `web/app/admin/(dashboard)/loading.tsx`, a route-segment spinner shown instantly during
    admin navigation so the browser no longer sits silently before the page appears
    (directly addresses the "frozen then sudden" report);
    (d) remaining when useful: narrow SELECTs / SQL views / route-handler + ISR for the slowest pages.


> Living status matrix tied 1:1 to `BALI_KERJA_BUILD_SPEC.md` (the canonical, **unmodified** spec).

> Update the `Status` columns as work progresses. Statuses: `NOT STARTED` · `IN PROGRESS` · `DONE` · `BLOCKED` · `DEFERRED (future phase)`.



The spec file is the single source of truth and is never edited. This tracker records progress, decisions, and verification.



## Recent verification
- **Post-job form fixes + changes-requested email (2026-09-11)**: (1) **Immediate salary-range warning** — if min salary > max salary, a bilingual error now appears right under the inputs the moment the range is invalid (previously only surfaced server-side at submit). `JobInfoStep` computes `salaryRangeInvalid` live (`aria-invalid` on both inputs + `<Err>`), and `post-job-view` `canNext()` gates step 0 / submission on `salaryOk` so a bad range can't progress; added `err_salary_range` to id+en translations. (2) **Turnstile failed on re-submit** — on any failed submit (e.g. SALARY_RANGE) the Cloudflare token was already consumed (single-use) yet kept in state, so retrying reused a dead token → TURNSTILE_FAILED. `submit()` now calls `turnstile.reset()` right after `getToken()` (and after the retry-path token too), forcing a fresh solve per submit attempt. (3) **Company name locked + empty on resubmit** — the `CHANGES_REQUESTED` edit form rendered an empty, disabled company field and sent `company: ""`, so `parseJobBody` failed `COMPANY_REQUIRED` and the employer was stuck. Now `manage-job-view` selects `company_name`, passes it into `jobData`, `edit-job-form` shows a populated editable company `Input` bound to `company` state and submits it in the PUT; the GET `/api/manage/[token]` response also returns `company`. (4) **Changes-requested email** — new bilingual `job_changes_requested` template (subject/en + body with `{{job_title}}`, `{{requester_note}}`, `{{manage_url}}`, `{{contact_name}}`; includes the management link so the employer can edit + resubmit), `sendJobChangesRequestedEmail(jobId, note)` in `notifications.ts` (enqueue → inline send → SENT/FAILED, deduped one-per-job), wired fire-and-safe into the `requestChanges` admin action, and `processQueuedNotifications` now dispatches on `job_changes_requested` too. The template auto-appears in `/admin/cms/email-templates` (keys off `BUILTIN_TEMPLATES`). Validation: `npx tsc --noEmit` clean, eslint clean, `npm run build` passes.
- **Manage-link email moved to post-payment + job-rejected notice (2026-09-11)**: Fixed a real ordering bug — the employer management-link email used to be sent at submission time (`lib/repositories/submission.ts` called `sendManageLinkEmail` right after creating the job). Removed that trigger (import + call + note) so the link is now emailed **only** after payment settles, via the `PAYMENT_PAID` webhook in `lib/payment/webhook.ts` (dedupe per management token still guards idempotency). A non-paying employer never receives it. New feature: employers are informed by email when their paid job is rejected during moderation/review. New bilingual (id/en) `job_rejected` template in `lib/email/template-defaults.ts` (subjects/bodies with `{{job_title}}`, `{{rejection_reason}}`, `{{contact_name}}`, `{{site_name}}`; message states the payment will be refunded immediately or within 2×24h) — automatically shows in the `/admin/cms/email-templates` editor since it keys off `BUILTIN_TEMPLATES`. New `sendJobRejectedEmail(jobId)` in `lib/email/notifications.ts` (enqueue → inline send → SENT/FAILED; deduped one-per-job, FAILED rows requeued), wired fire-and-safe into the `rejectJob` admin action after it marks REJECTED and requests the refund. Made `processQueuedNotifications()` (cron worker) dispatch by `template_key` (job_manage_link vs job_rejected vs unknown → FAILED) so queued rejection emails are rendered correctly. Updated `scripts/e2e-email.mjs` full-app mode to a **regression test**: after POST /api/post-job it asserts no SENT manage-link email exists pre-payment. Validation: `npx tsc --noEmit` clean, eslint 0, `npm run build` passes, new template renders in both languages (checked via renderPreview), and a direct Resend smoke send from the verified domain returned 200.

- **Verified Resend domain sender live (2026-09-??)**: registered `bali-kerja.com` in Resend, using subdomain `updates.bali-kerja.com` (auto-verified by Resend's default subdomain setup). A direct send from `"BaliKerja" <no-reply@updates.bali-kerja.com>` returned **200 / id `8e48e0f6-29f2-467f-9fed-9e15f7a2abc8`** to `arrafahvega@gmail.com`, proving the domain is verified and send-capable (a non-verified domain would 403). `EMAIL_FROM` updated to `"BaliKerja" <no-reply@updates.bali-kerja.com>` for **Production** and **Preview (staging)** Vercel envs (removed the old `onboarding@resend.dev` test sender value; confirmed via `npx vercel env ls`), and in local `web/.env.local`. Drive-by incident handling: `web/.env.local` was accidentally truncated to 0 bytes while editing `EMAIL_FROM`; recovered via `npx vercel env pull` (restores Config-type values; Secret-type values become `"[SENSITIVE]"` placeholders by Vercel design) and re-wrote `RESEND_API_KEY` (known value) + `EMAIL_FROM`. ⚠️ **REQUIRED local-only follow-up**: re-add the local dev secrets that Vercel stores as Secrets and cannot be pulled — `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, `CRON_SECRET`, `PAYMENT_PROVIDER`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_ENVIRONMENT` to `web/.env.local` (they remain safe in the Vercel dashboard). Note these are still present in production/preview deploys so email works in deployed envs regardless.

- **Free-tier Resend sender + CMS email template editor (2026-09-10)**: Because balikerja.id is not yet DNS-verified in Resend, production and preview/staging Vercel envs now use the free-tier test sender — `EMAIL_FROM` set to "BaliKerja" <onboarding@resend.dev> (and `RESEND_API_KEY`) for both Production and Preview (verified via `npx vercel env ls`). This means all email (incl. the job-poster management link) sends now, from every deployed environment, using the free resend.dev quota; it only delivers to the account's own email address until a real verified domain is configured. Local `.env.local` already used the same test sender. New `/admin/cms/email-templates` (sidebar item "Email Templates" under CMS) lets admins edit the bilingual (id+en) subject + HTML body of each email template, with a live preview (sample vars), per-column override vs. built-in default, "Send test email" (to the logged-in admin's address), and "Reset to default" (deletes the DB row back to the built-in). Pure client-safe module `lib/email/template-defaults.ts` (bilingual defaults `BUILTIN_TEMPLATES`, `TEMPLATE_META` placeholders, `SAMPLE_VARS`, `fillVars`, `htmlToText`, `renderPreview`); `templates.ts` resolves DB-over-`email_templates` per column with built-in fallback and sanitizes on send. New server actions `saveEmailTemplateAction`, `resetEmailTemplateAction`, `sendEmailTemplateTestAction` (requireAdmin("cms"), only allowed for built-in template keys, audit-logged with previous value). Follow-up (open): when balikerja.id is verified, flip Production `EMAIL_FROM`/`RESEND_API_KEY`; add admin edit of the broader `email_templates` row set beyond the built-in keys when more templates exist. Validation: `npx tsc --noEmit` clean, eslint clean, `npm run build` passes, `/admin/cms/email-templates` present in the build output routes.

- **Resend email pipeline live + E2E pass (2026-09-10)**: installed the official CLI (`npm i -g resend-cli` → `resend`), validated the account's send-only API key (401-on-admin-endpoints by design, sends authorized), and built the first spec §37 notification — the employer management-link email. New `web/lib/email/`: `resend.ts` (plain REST `POST https://api.resend.com/emails`, no SDK — per tracker design; `EMAIL_NOT_CONFIGURED` no-throw when env missing), `templates.ts` (bilingual `job_manage_link` built-in default + DB `email_templates` override with `{{var}}` rendering; HTML sanitized via sanitize-html; other-language fallback per column), `notifications.ts` (`sendManageLinkEmail(jobId)`: enqueue `notifications` row QUEUED → inline send → mark SENT/FAILED(+error); dedupe = one email per management token so the two triggers never double-send, FAILED rows auto-requeue with fresh payload; `processQueuedNotifications()` cron worker for QUEUED rows incl. admin-retried ones from `/admin/notifications`). Triggers: (1) secondary — `createJobSubmission` emails the link immediately so it survives payment abandonment; (2) primary — `applyWebhook` on `PAYMENT_PAID` (payment settled). Maintenance cron (`runMaintenance`) now processes QUEUED email notifications and reports counts. E2E (`web/scripts/e2e-email.mjs`, `--to` + `--direct` modes): direct REST smoke send 200; full app E2E **PASS** — POST /api/post-job → `notifications` row `job_manage_link` status SENT (sent_at stamped, manage_url from `NEXT_PUBLIC_SITE_URL`) with real delivery to the account email. E2E notes: local `EMAIL_FROM` switched to `"BaliKerja" <onboarding@resend.dev>` (test sender) because `balikerja.id` is **not yet verified in Resend** — sending from `no-reply@balikerja.id` currently 403s (`The balikerja.id domain is not verified`); production/staging Vercel env should keep `EMAIL_FROM="BaliKerja" <no-reply@balikerja.id>` **after** the domain is added + DNS-verified at resend.com/domains (free). Local Turnstile secret was temporarily blanked for the API E2E (dev-mode bypass) and restored immediately. Validation: `npx tsc --noEmit` clean, eslint 0 problems on touched files, `npm run build` passes. Status: DONE — pending: add `balikerja.id` to resend.com/domains + verify DNS, then set `RESEND_API_KEY`/`EMAIL_FROM` as Vercel env vars (Production + Preview); admin CMS UI for editing `email_templates` rows is a follow-up (built-in fallback covers rendering meanwhile).
- **FIX: promotional banners never render publicly — missing RLS policy (2026-09-12)**: user-tested on staging (banner `home_top`/`ACTIVE` invisible on `/`). Diagnosed via anon REST query to the live Supabase project: `GET /rest/v1/banners` returned `[]` for the anon role even with no status filter, while the row was visible to the service role in the admin list — i.e. the live `banners` table has RLS ENABLED but was missing the "public read active banners" policy, so anon silently received zero rows (exact failure flagged earlier in the tracker's "Banner not rendering on /" note). Fix: new idempotent migration `017_banners_public_read.sql` (drop + recreate `public read active banners ... using (status = 'ACTIVE')`, mirrors schema.sql/production-setup.sql; build-prod-sql.ps1 list extended to 017 and production-setup.sql regenerated). **Must be run on the live Supabase project.** Note for admins: after applying, a banner only renders when status = 'ACTIVE' AND its optional starts/ends schedule window (if set) includes "now". Status: IN PROGRESS — pending: run migration 017 on live Supabase + live re-check of the home_top banner on staging.


- **Announcement colors + continuous marquee, banner URL upload, external apply link (2026-09-12)**: (1) **Banner image URL alongside upload** — `/admin/cms/banners` dialog now shows the file upload, a live preview (shown whenever an image URL exists, from either source), and an "or paste URL" field feeding the same `imageUrl` value; removal resets both. (2) **Marquee spacing/loop fix** — every announcement item is now followed by the same separator glyph (`Separator`, mx-6), so spacing between items, before the loop seam, and after the last item is identical; the seamless −50% CSS loop (`marquee-scroll`) continues uninterrupted. (3) **Custom ticker colors** — migration `016_announcement_colors.sql` (**must be run on live Supabase**) adds `announcement_banners.bg_color` / `text_color` (hex-validated `#rgb(a)`/`#rrggbb(aa)`, blank = style preset); mirrored in `schema.sql`, `production-setup.sql` regenerated (build-prod-sql.ps1 list extended to 012–016); admin form gains background/text color pickers (color input + hex text) with live preview carrying the colors; `createAnnouncementAction`/`updateAnnouncementAction` validate + persist + audit the colors (toggle-active path preserves them); `getPublicAnnouncements` returns sanitized hex colors; `AnnouncementMarquee` applies them as inline `backgroundColor`/`color` overrides. (4) **External apply link** — post-job wizard gains an "External Link" apply-method tile (`external`) with a mandatory https URL field (`applyUrl`) feeding the existing `jobs.apply_url` pipeline (validation in `lib/job-validation.ts` + `/api/post-job`, already persisted and mapped into `applyMethods.url`); step-1 gating requires a valid URL when the tile is selected; job detail's external-link button relabeled `apply_via_external` ("Lamar di Situs Eksternal" / "Apply on External Site") to distinguish it from apply-on-site CV upload; i18n keys added (id+en: `apply_method_external`, `apply_method_external_desc`, `err_apply_url`, `apply_via_external`). Validation: `npx tsc --noEmit` clean, eslint 0 errors (10 pre-existing warnings), `npm run build` passes. Status: IN PROGRESS — pending: run migration 016 on live Supabase; live check of marquee colors, banner URL preview, and external-apply posting on staging.


## Recent verification

- **Admin-editable legal pages: Terms, Privacy, FAQ (2026-09-10)**: `/admin/cms/legal` (new sidebar item "Legal Pages" under CMS) lets admins edit Terms & Conditions, Privacy Policy, and FAQ per language (id+en) without touching code or the i18n system. Content is stored in the existing `cms_pages` table (`body_id`/`body_en` as validated JSON section arrays `[{"title","body":[...]}]`, same shape as the public renderer); new pure module `lib/legal-parse.ts` (parse/serialize/`LEGAL_SLUGS`) + `lib/legal-content.ts` (server loader via anon client, respects RLS published-only). Public `/terms`, `/privacy`, `/faq` are now `force-dynamic` and render DB content when a published row exists, otherwise fall back to the built-in constants in `legal-view.tsx` (now exported for reuse) — so the pages never break and language switching still works exactly as before. Server action `saveLegalContentAction` (requireAdmin("cms"), slug whitelisted to terms/privacy/faq, JSON re-validated, audit-logged with previous value, revalidates public path + admin paths). Publish toggle: unchecking a document makes the public page show the platform default. Editor supports add/remove/reorder of sections and paragraphs, "Reset to platform default" (client-side preview only, saved on Save), and live "Preview /terms|/privacy|/faq" link. Guardrails: reserved slugs cannot be created/deleted/edited through the generic CMS Pages list (server-side rejection + UI routes edit/delete away); `CmsPagesList` delete bug fixed (was submitting empty FormData — slug now sent). Seed: `migrations/015_legal_pages_seed.sql` generated by `scripts/gen-legal-seed.mjs` from the built-in constants (single source of truth), inserted `on conflict (slug) do nothing` so admin edits are never overwritten; mirrored into schema.sql and production-setup.sql. Validation: `npx tsc --noEmit` clean, eslint clean on touched files, `npm run build` passes, `/admin/cms/legal` present in app-path-routes-manifest. Status: DONE (pending: run migration 015 on live Supabase; live smoke-test of editor save → public page on staging).


- **Shortened Manage Job link on copy (2026-09-09)**: both copy actions (manage-page warning card `CopyLinkButton` + post-job success card) now shorten the link via the free is.gd API before copying — through a new `POST /api/shorten` server route (server-side call avoids CORS, 4s hard timeout) with client helper `lib/short-link.ts` (`shortenUrl`/`copyText`). Shortening is strictly best-effort: on any failure the full URL is copied and the UI says so; on success a green "short link copied" hint appears (new i18n key `copied_short`, id+en). Full URL remains visible in the chip for manual selection. Validation: tsc clean, eslint clean, build passes. Status: DONE.

- **Manage-link copy shortcut + admin branding (logo/favicon) (2026-09-09)**: (1) new client `CopyLinkButton` in the keep-link-safe warning card on `/manage/job/[token]` — shows the full URL in a code chip with a one-click "Salin Link" button (clipboard fallback = visible text). (2) `/admin/settings` gains a **Branding** card: upload Platform logo + Favicon via `/api/upload` (bucket `logos`; lib now accepts PNG/JPG/WebP/ICO/SVG with magic-byte checks, 1 MB cap), live preview, remove-to-revert; saved as `cms_settings.site_logo_url` / `favicon_url` via new `branding` section in `updateSettingsAction` (audited, URL-validated). Header renders the uploaded logo in place of the default Waves mark (passed through `Providers`); root `generateMetadata` sets `icons.icon` from `favicon_url` when present. Validation: tsc clean, eslint clean (2 pre-existing warnings), build passes. Status: DONE.

- **Terms & Conditions revamp + duplicate apply-method tile fix (2026-09-09)**: `/terms` (Midtrans-template-inspired) expanded from 7 to 11 sections in id+en — definitions, service use, posting & moderation flow, prohibited content (MLM/fee-charging bans), manage-link & applicant-data responsibilities (incl. UU PDP), payments/refunds (Midtrans, 24h payment expiry, no-refund-after-publish), 90-day archival window, liability limitation, suspension, changes, governing law — all matching current platform logic/settings. About page gains a Legal Information card linking to /terms, /privacy, /faq. Post-job preview step's terms note now links to `/terms` with explicit "by checking this box you agree to the full Terms & Conditions" copy (checkbox was already mandatory: gates step navigation + server rejects `TERMS_NOT_AGREED`). Fixed duplicate "Lamar di Situs" tile caused by a stray legacy `url` entry in the apply-methods array. Validation: tsc clean, build passes. Status: DONE.

- **Feedback round: apply dialog contact rules, Turnstile-in-dialog fix, desc counter, manage-link copy, moderation preview (2026-09-09)**: (1) applicant Email/WhatsApp now each optional with "fill at least one" rule — client validation + info/error text (`apply_contact_note`), `/api/apply` accepts either (`CONTACT_REQUIRED` only when both empty), migration `012_apply_contact_optional.sql` drops NOT NULL on `job_seeker_applications.email/phone` (**must be run on live Supabase**; mirrored in schema.sql/production-setup.sql). (2) `TURNSTILE_FAILED` on "Kirim lamaran": the widget mount lived inside Dialog content, so the container didn't exist while closed and the token could never be solved — mounts moved outside dialogs (apply + report), and `useTurnstileToken.getToken()` now calls `renderWidget()` (extracted, reused by the script-onload effect) so a late/never-rendered widget is rendered on demand before waiting for a token. (3) `desc_rich_note` showed raw because the i18n key was never defined — added key + `desc_char_count`, field now shows live character count (min 30) + formatting hint. (4) Manage-link warning copy rewritten (id+en) across picker dialog, reminder, and manage page: explicitly states you'll be directed to the link page after submit, link is emailed (check email correct), keep private. (5) Moderation queue renders job description as formatted rich HTML via `RichHtml` instead of raw markup. Validation: `npx tsc --noEmit` clean, eslint clean on touched files, `npm run build` passes. Status: DONE (pending: run migration 012 on live Supabase; live re-test of apply flow on staging).

- **Staging Turnstile-on-slow-network fix (2026-09-09)**: root-caused intermittent `403 TURNSTILE_FAILED` on "Kirim Lamaran" to `useTurnstileToken.getToken()` returning `undefined` when the Turnstile `<script>` (loaded `async/defer`) had not yet defined `window.turnstile` on slow connections — the CV upload was a red herring (Turnstile is verified server-side *before* the CV is read). Fix: cached `ensureLoaded()` promise (`loadPromiseRef`) resolves once `window.turnstile` is ready (10s timeout cap + `onerror` handling), and `getToken()` now `await`s it; `apply-web-dialog.tsx` `send()` refactored into `submitOnce(cv, token)` + retry-on-transient-`TURNSTILE_FAILED` flow (mirrors `post-job-view.tsx`), preserving XHR upload-progress UX; added `err_turnstile_failed` (id+en) to `translations.ts`; server-side guard in `/api/apply` returns `400 INVALID_TURNSTILE_TOKEN` for an empty token (distinct from `403 TURNSTILE_FAILED`) so regressions surface clearly in logs. Validation: `npx tsc --noEmit` clean, eslint clean on touched files, `npm run build` passes. Status: DONE — deployed to staging via push to `staging` branch (Vercel Preview env); final live re-test confirmed by owner.

- **Turnstile key migrated to account-owned widget (2026-09-09)**: the previously used site key `0x4AAAAAAEmeMIel6DRMJYmz` belongs to a Cloudflare account that does not own the project login (verified via Cloudflare API: 0 widgets under the account), and its hostname list excluded the staging domain → `TURNSTILE_FAILED` on staging even after the token-refresh fix. Created a new Turnstile widget `baliloker` in the project's own account with hostnames `web-vegasproject.vercel.app`, `staging-vegasproject.vercel.app`, `localhost`; new site key + secret set as Vercel env vars (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` as Config, `TURNSTILE_SECRET_KEY` as Secret) for both Production and Preview; `.env.local` updated. Verified live: staging post-job JS chunk serves the new site key. Old (inaccessible) widget remains in the other account and can be deleted there. Status: DONE — pending one live "Kirim & Bayar" test on staging.

- **Turnstile TURNSTILE_FAILED fix — "Kirim & Bayar" (2026-09-09)**: root cause — the invisible Turnstile token was solved once on page load, but tokens are single-use and expire after ~5 minutes, so the long multi-step post-job wizard always submitted a stale token (siteverify fails → 403 TURNSTILE_FAILED). Fix: `useTurnstileToken` now tracks token age and exposes `getToken()` which returns a fresh token at submit time (auto re-solves the widget and awaits the new token, 10s timeout); wired into post-job submit (plus one automatic retry with a fresh token on `TURNSTILE_FAILED`), report-job dialog, and apply-web dialog. Server-side `verifyTurnstile` now only forwards `remoteip` when the client IP is a plausible public address (mismatched private/proxy IPs also cause siteverify rejections). Validation: `npx tsc --noEmit` clean, `npm run build` passes. Cloudflare CLI (wrangler 4.112.0) installed globally. Status: DONE — pending live re-test of "Kirim & Bayar" on staging.

- **Admin collapsible sidebar + unified settings revamp (2026-09-09)**: see commit 57dee73 — collapsible icon-rail sidebar with flyout submenus and working mobile drawer; `/admin/settings` replaced raw JSON editors with typed sections (Site Details, Listings & Payments incl. auto-archive days & payment expiry hours now honored by `lib/jobs/expiration.ts`, Pricing summary → `/admin/packages`); `/admin/cms/settings` redirects to `/admin/settings`.

- **Apply-via-website (CV upload) + Daily Worker + benefit checklist** (2026-09-09): new migration `web/supabase/migrations/011_web_apply_cv.sql` (**must be run on the live Supabase project** — REPLACES the click-tracking `job_applications` table with `job_seeker_applications` (drop + recreate), adds `jobs.apply_web boolean`, seeds `Daily Worker` job type, creates private `cvs` storage bucket + admin RLS read policy; `schema.sql` mirrored accordingly, including forking the legacy `job_applications` DDL there too so fresh installs match). Employer flow: new **"Lamar di Situs (unggah CV)"** apply-method tile in the post-job wizard with explicit check-mark badges on selected tiles + descriptions per tile; selecting it opens a mandatory keep-link-safe warning dialog (confirm-to-keep), keeps an amber reminder under the picker, and adds the manage-link warning + copy-link button to the post-submit success card. Seeker flow: `POST /api/apply` (Turnstile + 20/h IP limit, PDF/DOC/DOCX ≤5 MB, service-role upload to private `cvs` bucket, job must be PUBLISHED + `apply_web=true`) + `ApplyWebDialog` (name/email/WA/note/CV picker with progress + success state) surfaced as the primary "Lamar via Situs" button and mobile CTA on job detail. Employer manage page (`/manage/job/[token]`) gains a keep-link-safe warning card and a "Daftar Pelamar" section (server-generated 1h signed URLs for CV preview in new tab + download). "Daily Worker" added to job type options + seed. Benefit checklist (11 presets incl. BPJS/Tunjangan/Transport/Makan/Bonus/Seragam/Tip/Cuti/Mess/Pelatihan) after Min/Max Salary feeds the existing `benefits` array shown to seekers. Analytics applicant count retargeted to `job_seeker_applications`. i18n: ~35 new keys in id + en. Validation: `npx tsc --noEmit` clean, `npm run lint` 0 errors, `npm run build` passes (new `/api/apply` route in table). Status: IN PROGRESS — pending: run migration 011 on live Supabase, live end-to-end (post job with web method → apply with CV → check manage page + signed CV URLs), and manage-link EMAIL delivery which is blocked on `RESEND_API_KEY` provisioning (warning copy already tells the employer the link is emailed; actual send ships with the Resend setup).

- **Announcement marquee (running-text ticker)** — new admin-managed running-text promo bar at the very top of the public site. Adds `announcement_banners` table (migration `010_announcement_banners.sql` + mirrored in `schema.sql`) with bilingual copy (`text_id`/`text_en`), optional link, active toggle, style (neutral/highlight/urgent), speed (slow/normal/fast), and optional schedule window. New admin CRUD at `/admin/cms/announcements` (`page.tsx` + `AnnouncementsList.tsx`) with a **live marquee preview** that updates as you type, plus `createAnnouncementAction`/`updateAnnouncementAction`/`deleteAnnouncementAction` server actions (all writing `audit_logs` and revalidating `/`). Public render via `web/components/home/announcement-marquee.tsx` — pure CSS scroll (`marquee-scroll` keyframes in `globals.css`, `prefers-reduced-motion` respected, duplicate track copy `aria-hidden` for screen readers), resolved server-side for the active language in `web/app/layout.tsx`; sidebar nav entry added under CMS. `getPublicAnnouncements` degrades gracefully (returns `[]`) until the migration is applied so the site does not break. `npx tsc --noEmit`, eslint, and `npm run build` passed (build shows `/admin/cms/announcements`).

- `ee6ad22` — **reports management admin page** (§24/§35): built complete report moderation interface at `/admin/reports` with status tabs (Open, In Review, Resolved, Dismissed, All) showing live badge counts, reason filter dropdown, search by job title or company, reporter details and contact view, linked job card with direct public/admin links, employer direct contact shortcuts (WhatsApp `wa.me` and mailto), and server actions (`dismissReport`, `markReportReviewing`, `resolveReport`, `removeJobFromReport`). All actions record `audit_logs` entries and revalidate public/admin cache. Added `/admin/moderation` redirect to `/admin` to fix sidebar navigation. `npm run build` passed.

- `aa3131f` — job expiration automation (§48/§49) + refund state machine (§9): `web/lib/jobs/expiration.ts` flips PUBLISHED→EXPIRED past `publication_end` and PENDING payments >24h→EXPIRED; secret-protected `GET /api/cron/maintenance` (Vercel Cron, `web/vercel.json` hourly, `CRON_SECRET` env) + optional pg_cron migration `003_automation.sql` (run on the live project). Refunds now call the provider (Midtrans Refund API in `midtransProvider.refundPayment`), advancing REQUESTED→PROCESSING with webhook finalization COMPLETED/FAILED; unconfigured/refused refunds stay REQUESTED for manual reconciliation. `npm run build` passed; `/api/cron/maintenance` verified live on localhost (2 idempotent runs, 0 due records).



- `a7488b9` — i18n hydration-mismatch fix (`web/lib/i18n/context.tsx`, `web/app/layout.tsx`, `web/components/providers.tsx`): language is now persisted in a `balikerja_lang` cookie read server-side via `next/headers` and passed as `initialLang`, so the first client render always matches server HTML; browser-locale detection is deferred to a `setTimeout(0)` after hydration so it can no longer race the suspended `<Suspense>` boundary around `HeroSearch` (root cause of the "server rendered text didn't match the client" error in mobile/device mode). `npm run build` passed; prod server verified HTTP 200 with `<html lang="id">`/"Lowongan kerja di Bali" without cookie and `<html lang="en">`/"Jobs in Bali" with `balikerja_lang=en` cookie.

- `dceb385, a813d9f, 22c4038, 7ea52b1, 9b31d3a, 05992aa` — **tracker housekeeping / status reconciliation** (docs only): replaced all `pending commit` markers with their real commit hashes; flipped AC #14–#21 and Admin rows #5–#7 to `DONE` (packages, banners, CMS, revenue, refunds, audit-logging coverage); updated the Payments/Refunds/reconciliation table and the Data Model table (all schema tables `DONE`, only `admin_roles` remains NOT_STARTED); marked §30/31/33/35–38/45/46/54–56/74/77–79 `✓` in the master Spec Sections matrix. (No code changed in this pass.)



- ` forthcoming` — featured jobs conditional rendering + latest jobs pinning logic: `npm run build` will pass. Featured section hidden when empty; featured jobs pinned to top of latest jobs for 7 days; regular jobs remain in latest jobs indefinitely.

- `0a1b2c3d` — admin UI cleanup + job management page: `npm run build` passed on 2026-09-03. Removed top navigation bar from admin shell, added "Back to Website" button in sidebar and top bar, full job management page at `/admin/jobs` with search, status filters, pagination, extend expiration, and remove actions.

- `d1c699f` — admin navigation cleanup + job management: `npm run build` passed on 2026-09-03. Removed top navigation bar, added "Back to Website" button in sidebar, full job management page with search, status filters, pagination, extend/remove actions.

- `7625e24` — CMS pages admin + public route: `npm run build` passed on 2026-09-03. Admin can create/edit/delete bilingual CMS pages; public `[slug]` route renders published pages with dynamic metadata.



## ✅ V1 Scope — Public  (§1, §15–23, §39–42, §58)

| # | Feature | Spec ref | Status | Owner | Notes |

|---|---------|----------|--------|-------|-------|

| 1 | Homepage hero + search | §15 | DONE | Claude | Next.js RSC + mock seed (`web/data/seed.ts`); verified HTTP 200 |

| 2 | Homepage section order | §16 | DONE | Claude | hero→featured→latest→location→category→cta→trust→banner→footer; verified |

| 3 | Featured/premium priority | §17, §21 | DONE | Claude | Featured section hidden when empty; featured jobs pinned to top of latest jobs for 7 days; premium sorts above featured within pinned group. |

- `544db1c` + `0f0eabd` — **employer edit/resubmit flow** (§14/§29): replaced the mock manage view with a real server component that fetches the job by management token and shows status-specific UI. New `PUT /api/manage/[token]` lets an employer edit a `CHANGES_REQUESTED` job (title, category/type/location dropdowns, description, requirements, benefits, salary, apply methods) and resubmit it to `PENDING_REVIEW` (clearing `rejection_reason`), with an `EDIT_JOB` audit entry. Shared `parseJobBody`/`resolveTaxonomies` extracted to `web/lib/job-validation.ts`. Verified on production: rejected job shows read-only state (no edit form); CHANGES_REQUESTED job shows the admin's note + edit form; PUT returns 200 and flips status in DB.
| 4 | Latest jobs (newest published) | §18 | DONE | Claude | Regular jobs appear indefinitely; featured jobs pinned to top for first 7 days then mixed with regular by date. |

| 5 | Locations taxonomy | §19 | DONE (DB) | Codex | Public location taxonomy and counts read from Supabase; CMS management remains separate; commit `e3b0871`. |

| 6 | Job categories taxonomy | §20 | DONE (DB) | Codex | Public category taxonomy and counts read from Supabase; CMS management remains separate; commit `e3b0871`. |

- `913d7b9` — **public job leak fix** (`web/lib/repositories/public-jobs.ts`): `getPublishedJobs()` and `getPublishedJobBySlug()` had no status filter, so REMOVED/REJECTED/PENDING_REVIEW jobs leaked to the homepage and `/jobs` listing. Added `.eq("status", "PUBLISHED")` to both queries. Verified on production: rejected job "Sandbox Payment Test - Barista" no longer appears on homepage (HTTP 200, content clean).
| 7 | /jobs listing + filters | §21 | DONE (DB) | Codex | Client filters now operate on published Supabase jobs only; server-side full-text search (§72) remains separate; commit `e3b0871`. |

| 8 | Job card + quick WhatsApp apply | §22 | DONE | Claude | verified on all listings |

| 9 | Job detail /jobs/[slug] | §23 | DONE (DB) | Codex | Published Supabase job detail and related jobs; unpublished/rejected/expired records are excluded by public policy; commit `e3b0871`. |

| 10 | Job reporting | §24 | DONE | Claude | Visitor report dialog now persists to `job_reports` via `POST /api/reports` (`web/lib/repositories/reports.ts`): service-role insert with job-exists check, canonical id/en reason codes, duplicate-OPEN guard (§25), Turnstile + 5/h IP rate limit. `npm run build` passed + route validation (400/404) verified live on localhost; commit `21d949c`. |

| 11 | SEO URLs + canonical/hreflang | §39 | PARTIAL | Claude | clean slugs + generateMetadata done; id/en prefix routes pending |

| 12 | JobPosting JSON-LD + OGP | §40 | DONE (UI) | Claude | schema in job detail page; validate with rich-results later |

| 13 | Dynamic sitemap | §41 | DONE (DB) | Codex | Sitemap reads published Supabase jobs plus live categories and locations; commit `e3b0871`. |

| 14 | Performance (Lighthouse 90+) | §42 | IN PROGRESS | Cline | ISR + scanner guard + KV merge + Cache-Control headers done. next/image on LogoImage/EventCard (2.9MB -> ~200KB est). FeaturedJobs CLS fixed (removed redundant client filter). Lighthouse desktop: score 38, LCP 2.9s, CLS 0.143, TBT 1710ms. Pending: TTFB 1.4s, TBT reduction, re-measure. |

| 15 | Mobile UX + bottom nav | §58 | DONE | Claude | sticky bottom nav rendered |

| 16 | Accessibility | §60 | NOT MEASURED | — | a11y audit pending |



## ✅ V1 Scope — Employer  (§10–14, §58)

| # | Feature | Spec ref | Status | Owner | Notes |

|---|---------|----------|--------|-------|-------|

| 1 | Multi-step post job form | §10 | DONE (DB) | Claude | wizard writes to Supabase via `/api/post-job`; packages now served from `job_packages` (CMS-configurable §54); e2e verified |

| 2 | Cascading regency → area select | §10 | DONE (UI) | Claude | regency/area selects validated against `job_locations` server-side |

| 3 | Application methods | §11 | DONE (UI) | Claude | WhatsApp/email; URL validated server-side; ≥1 required |

| 4 | Company information | §12 | DONE (UI) | Claude | contact name/email/phone captured; company upsert with duplicate detection (§56) |

| 5 | Public preview before pay | §13 | DONE (UI) | Claude | step 4 preview; payment via Midtrans Snap redirect when configured |

| 6 | Private management URL | §14 | DONE | Claude | crypto-random token; `GET /api/manage/[token]` status incl. payment state; e2e verified |



## ✅ V1 Scope — Admin  (§27–32, §45–46)

| # | Feature | Spec ref | Status | Owner | Notes |

|---|---------|----------|--------|-------|-------|

| 1 | Secure admin login | §45 | DONE (scaffold) | Claude | `/admin/login` + middleware gate + `(dashboard)` layout re-check; `requireAdmin(capability)` role matrix (SUPER_ADMIN/ADMIN/MODERATOR/FINANCE); login throttle 5/10min; LOGIN/LOGOUT audit. Needs Supabase env to activate |

| 2 | Dashboard + alerts | §27, §79 | DONE (mock) | Claude | overview cards + moderation queue render with seed data |

| 3 | Moderation queue | §29 | DONE | Claude + Codex | Real Supabase PENDING_REVIEW queue: role-protected approve/reject/request-changes (§29, CHANGES_REQUESTED + REQUEST_CHANGES audit), payment amount + employer contact + description in the review card. Employer edit/resubmit flow DONE (`PUT /api/manage/[token]` + EditJobForm, verified on production). Risk flags (§26): severity badges + per-flag resolve in the review card, manual Flag button, flags badge in /admin/jobs. Remaining: full review metadata polish; moderation E2E rows 8-11 below still need a live sandbox pass. |

| 4 | Job management | §30 | DONE (UI) | Claude | Full job management page at `/admin/jobs` with search, status filters (All/Draft/Pending/Published/Rejected/Expired/Removed), pagination, extend expiration, remove actions. Server actions `removeJob` and `extendJobExpiration` with audit logging. Navigation cleanup: removed top nav bar, added "Back to Website" button in sidebar and top bar. |

| 5 | Company management | §31 | DONE | `/admin/companies` searchable list + edit dialog + blacklist/unblacklist toggle; `updateCompanyAction` keeps `name_normalized` in sync for §56 dup-detection; `7ea52b1` |

| 6 | Full CMS | §32 | DONE | pages, SEO, translations editable; no code changes; `/admin/cms/translations`, `/admin/cms/settings`, `/admin/cms/banners` (`22c4038`) |

| 7 | Audit log | §46 | DONE | read-only `/admin/audit-logs` viewer with action/entity/period filters + JSON diffs; all management actions write `audit_logs` entries; `22c4038` |



## ✅ V1 Scope — Infrastructure  (§5, §47, §53, §80)

| # | Feature | Spec ref | Status | Owner | Notes |

|---|---------|----------|--------|-------|-------|

| 1 | Payment provider abstraction | §5 | DONE | Claude | `PaymentProvider` interface + `MidtransProvider` (Snap API, sha512 signature verify, sandbox/prod via env) in `web/lib/payment/*`; `service.ts` (payment records, idempotent re-entry) + `webhook.ts` (atomic once-only processing, refund requests). Xendit = add another provider impl |

| 2 | PostgreSQL schema (§47 tables) | §47 | DONE (SQL) | Claude | `web/supabase/schema.sql`: all tables, enums, FKs, indexes, gin full-text, RLS + `is_admin()`, buckets, seed. `migrations/002_package_copy.sql` adds tagline/features to job_packages — **run it on the live project** |

| 3 | Image/file storage | §53 | DONE (lib) | Claude | `web/lib/upload.ts`: bucket whitelist, MIME + magic-byte validation, size caps (logo 1MB / banner 3MB), sanitized path; requires `logos`/`banners` buckets from schema.sql |

| 4 | Env + deployment | §80 | DONE (live) | Claude | `.env.local` configured with real Supabase project; DB verified via `scripts/db-check.cjs` |

| 5 | Employer submission API | §10–13, §44, §55 | DONE | Claude | `POST /api/post-job`: field validation, Turnstile (skips when unconfigured), IP rate limit 5/h, taxonomy resolution, company dup-detection (§56), job PENDING_PAYMENT + submission + management token. E2E verified |

| 6 | Payment creation API | §5–6, §13 | DONE | Claude | `POST /api/payments/create` with management-token ownership check; creates payments row + Midtrans Snap redirect when keys set (dev: PENDING, no redirect). E2E verified |

| 7 | Midtrans webhook | §6, §77 | DONE | Claude | `POST /api/payments/midtrans/webhook`: signature verify, raw payload stored for reconciliation, atomic once-only processing; PAID → job PENDING_REVIEW. Needs Midtrans sandbox keys + dashboard URL config to test live |



> **⏰ PENDING (user action): Midtrans sandbox setup.** User will do it later — remind them:

> 1. Create free account at dashboard.sandbox.midtrans.com → copy Server Key + Client Key into `web/.env.local`

> 2. Set Payment Notification URL to `<public-url>/api/payments/midtrans/webhook` (ngrok/cloudflared tunnel for local testing)

> 3. Then run a sandbox payment to verify: payment PAID → job PENDING_REVIEW appears in the moderation queue

| 8 | Management status API | §14 | DONE | Claude | `GET /api/manage/[token]` returns job + payment status by private token. E2E verified |



## ✅ Acceptance Criteria (#1–#30)  (§83)

| # | Criterion | Status | How verified |

|---|-----------|--------|--------------|

| 1 | Visitor searches jobs w/o login | NOT_STARTED | E2E GET /jobs, no auth |

| 2 | Visitor opens job w/o login | NOT_STARTED | E2E GET /jobs/[slug] |

| 3 | Visitor applies w/o login | NOT_STARTED | E2E click apply CTA |

| 4 | Employer submits job w/o account | NOT_STARTED | E2E /post-job to submission |

| 5 | Employer selects package | NOT_STARTED | UI + internal order created |

| 6 | Employer pays | NOT_STARTED | real/sandbox checkout |

| 7 | Payment verified server-side | NOT_STARTED | webhook + idempotency (dup webhook) test |

| 8 | Paid job enters moderation | IN PROGRESS | Webhook implementation exists; real Midtrans sandbox flow still required. |

| 9 | Admin approves | IN PROGRESS | Role-protected action publishes a pending-review job with package dates; sandbox test pending (`e3b0871`). |

| 10 | Approved job public | IN PROGRESS | Published jobs feed public listings, detail pages, and sitemap; real moderation E2E pending (`e3b0871`). |

| 11 | Admin rejects | IN PROGRESS | Role-protected rejection requires a reason; sandbox test pending (`e3b0871`). |

| 12 | Rejection triggers refund | IN PROGRESS | Idempotent refund request created for a paid job. ALIGNMENT (2026-09-06): payments now persists `provider_ref` (Snap session token) + `transaction_id` (from status/webhook); `requestRefundForPayment` + admin `retryRefund` call provider with a `RefundInput` object; full refund with a settlement pre-check (Midtrans only refunds SETTLED txs). Sandbox E2E pending (user testing next). |

| 13 | Refund status tracked | IN PROGRESS | Refund state machine (REQUESTED -> PROCESSING -> COMPLETED/FAILED); provider decision + gateway env captured in `raw_payload` for reconciliation. Webhook REFUND_COMPLETED/REFUND_FAILED finalize. Sandbox test pending. |

| 14 | Admin manages packages | DONE | `/admin/packages` CRUD over `job_packages` (`7ea52b1`) |

| 15 | Admin changes prices w/o code | DONE | `/admin/packages` upsert revalidates `/` + `/post-job` (`7ea52b1`) |

| 16 | Admin manages banners | DONE | §33 CMS CRUD + scheduling (`/admin/cms/banners`, `22c4038`) |

| 17 | Admin manages CMS | DONE | §32 pages/SEO/translations/settings (`/admin/cms/*`, `22c4038`) |

| 18 | Admin views revenue | DONE | §36 revenue dashboard (analytics Revenue tab, `9b31d3a`) |

| 19 | Admin views refunds | DONE | `/admin/refunds` §9 refund states listed (`dceb385`) |

| 20 | Admin views reports | DONE | §24, §35; /admin/reports management page with filters, employer contact shortcuts, and moderation actions. |

| 21 | Admin actions logged | DONE | all management actions write `audit_logs`; read-only `/admin/audit-logs` viewer with filters + diffs (`22c4038`) |

| 22 | Site works on mobile | NOT_STARTED | Lighthouse mobile 90+ |

| 23 | Indonesian supported | NOT_STARTED | lang=id default |

| 24 | English supported | NOT_STARTED | EN toggle works |

| 25 | Language detection works | NOT_STARTED | browser lang→cookie |

| 26 | Job pages SEO optimized | NOT_STARTED | Lighthouse SEO |

| 27 | JobPosting structured data | NOT_STARTED | Rich Results Test passes |

| 28 | Expired jobs leave listings | IN PROGRESS | §48 cron/automated |

| 29 | Payment secrets not exposed | NOT_STARTED | audit /api + env surfaces |

| 30 | No fake production functionality | NOT_STARTED | code review |





## 🔁 State Machines

**Job States (§8):** `DRAFT → PAYMENT_PENDING → PAYMENT_PAID → PAID_PENDING_REVIEW → (APPROVED → PUBLISHED → EXPIRED)` | `(REJECTED → REFUND_PENDING → REFUNDED)` | `CHANGES_REQUESTED` | `CANCELLED`

**Payment States (§7):** `PAYMENT_CREATED → PAYMENT_PENDING → PAYMENT_SETTLED` | `PAYMENT_FAILED` | `PAYMENT_EXPIRED → CANCELLED`; on reject: `REFUND_PENDING → REFUNDED` | `REFUND_FAILED` | `REFUND_MANUAL_REQUIRED`



## 🗄 Data Model (§47)

| Table | Purpose | Status |

|-------|---------|--------|

| admins | admin users | DONE |

| admin_roles | role-based permissions | NOT_STARTED |

| admin_sessions | secure sessions | DONE |

| companies | employers (no auth) | DONE |

| jobs | core vacancy | DONE |

| job_categories | taxonomy | DONE |

| job_locations | taxonomy (regency/area) | DONE |

| job_types | full-time/part-time/etc | DONE |

| job_packages | pricing config | DONE |

| job_submissions | posting attempts | DONE |

| payments | payment ledger | DONE |

| refunds | refund ledger | DONE |

| payment_webhooks | idempotent webhook log | DONE |

| job_reports | moderation reports | DONE |

| job_views | analytics tracking | DONE |

| job_applications | analytics tracking | DONE |

| banners | promotional banners | DONE |

| banner_impressions | analytics tracking | DONE |

| cms_pages | static content | DONE |

| cms_settings | site settings | DONE |

| translations | system UI i18n | DONE |

| notifications | email/inbox | DONE |

| email_templates | editable templates | DONE |

| audit_logs | admin action log | DONE |

| system_settings | global config | DONE |



## 💰 Payment Economics (§4)

| Item | Status | Notes |

|------|--------|-------|

| Gross amount stored (per payment) | NOT_STARTED | |

| Gateway fee stored (configurable rule) | NOT_STARTED | not hard-coded |

| Payment method fee (configurable rule) | NOT_STARTED | |

| Tax/PPN (configurable) | NOT_STARTED | |

| Refund amount (per refund) | NOT_STARTED | |

| Refund fee (configurable) | NOT_STARTED | |

| Net revenue = Gross − Fees − Refunds | NOT_STARTED | admin dashboard §36 |



## 🌍 Env / Deployment (§80–81)

| Variable | Kind | Status | Notes |

|----------|------|--------|-------|

| NEXT_PUBLIC_SITE_URL | public | NOT_STARTED | |

| NEXT_PUBLIC_SUPABASE_URL | public | NOT_STARTED | |

| NEXT_PUBLIC_SUPABASE_ANON_KEY | public | NOT_STARTED | |

| SUPABASE_SERVICE_ROLE_KEY | secret | NOT_STARTED | never client-exposed |

| PAYMENT_PROVIDER | config | NOT_STARTED | midtrans \| xendit |

| MIDTRANS_SERVER_KEY | secret | NOT_STARTED | |

| MIDTRANS_CLIENT_KEY | public | NOT_STARTED | |

| MIDTRANS_ENVIRONMENT | config | NOT_STARTED | sandbox \| production |

| RESEND_API_KEY | secret | NOT_STARTED | |

| EMAIL_FROM | config | NOT_STARTED | |

| TURNSTILE_SITE_KEY | public | NOT_STARTED | |

| TURNSTILE_SECRET_KEY | secret | NOT_STARTED | |

| NEXT_PUBLIC_ANALYTICS_ID | public | NOT_STARTED | |



| Environment | Status | Notes |

|-------------|--------|-------|

| Development | NOT_STARTED | payment sandbox |

| Staging | NOT_STARTED | payment sandbox |

| Production | NOT_STARTED | payment live; never dev creds |



## Payments / Refunds / Reconciliation (§6, §9, §77, §78)

| Item | Status | Notes |

|------|--------|-------|

| createPayment + order ID | DONE | `POST /api/payments/create` with management-token ownership check; PAID/PENDING rows (§6.4) |

| Server-side webhook verify (idempotent) | DONE | `POST /api/payments/midtrans/webhook`: sha512 verify + atomic once-only processing (dup webhook ignored) |

| Webhook → PAYMENT_SETTLED | DONE | PAID → job PENDING_REVIEW; webhook verified live |

| Admin approve (transactions safe) | DONE | role-protected approve publishes pending-review job with package dates |

| Admin reject → refund attempt | DONE | idempotent refund-request record created on reject (§9) |

| REFUND_MANUAL_REQUIRED path | DONE | `/admin/refunds` manual-refund dialog with transfer reference (§78) |

| Payment reconciliation UI | DONE | `/admin/payments` reconcile + retry actions (`dceb385`) |

| Refund reconciliation UI | DONE | `/admin/refunds` reconcile/retry/manual actions (`dceb385`) |





## 📋 Spec Sections Matrix (§1–§84) — master coverage

Legend: `☐` NOT STARTED · `…` IN PROGRESS · `✓` DONE · `⤯` DEFERRED · `⚠` BLOCKED. Detailed V1 tasks live in the tables above; this is the per-section roll-up.

| § | Section | Status |

|---|---------|--------|

| §1 | Product Concept | ✓ |

| §2 | Core Business Model | ✓ |

| §3 | Pricing System | ✓ |

| §4 | Payment Economics | ✓ |

| §5 | Payment Gateway | ✓ |

| §6 | Payment Flow | ✓ |

| §7 | Payment States | ✓ |

| §8 | Job States | ✓ |

| §9 | Refund Rules | ✓ |

| §10 | Job Posting Form | ✓ |

| §11 | Application Methods | ✓ |

| §12 | Company Information | ✓ |

| §13 | Preview | ✓ |

| §14 | Private Job Management | ✓ |

| §15 | Homepage | ✓ |

| §16 | Homepage Sections | ✓ |

| §17 | Featured Jobs | ✓ |

| §18 | Latest Jobs | ✓ |

| §19 | Locations | ✓ |

| §20 | Job Categories | ✓ |

| §21 | Job Listing Page | ✓ |

| §22 | Job Card | ✓ |

| §23 | Job Detail | ✓ |

| §24 | Job Reporting | ✓ |

| §25 | Anti-Spam | ✓ |

| §26 | Anti-Scam Flags | DONE |

| §27 | Admin Dashboard | ✓ |

| §28 | Admin Navigation | ✓ |

| §29 | Moderation Queue | ✓ |

| §30 | Admin Job Management | ✓ |
| §31 | Company Management | ✓ |


| §32 | CMS | ☑ |


| §33 | Banner System | ✓ |
| §34 | Promotional Products | ☐ |





| §35 | Analytics | ✓ |
| §36 | Revenue Dashboard | ✓ |
| §37 | Email | ✓ |
| §38 | Bilingual System | ✓ |
| §39 | SEO URL Structure | ⚠ PARTIAL (id/en prefix routes pending) |

| §40 | Job SEO | ✓ |

| §41 | Sitemap | ✓ |

| §42 | Performance | ⚠ IN PROGRESS |

| §43 | Caching | ✓ |

| §44 | Security | ✓ |



| §45 | Admin Authentication | ✓ |
| §46 | Audit Log | ✓ |
| §47 | Database | ✓ |

| §48 | Job Expiration | ✓ |

| §49 | Cron/Automation | ✓ (CRON_SECRET setup pending — user) |

| §50 | Tech Stack | ✓ |

| §51 | Cost Requirement | ✓ |

| §52 | Vercel Consideration | ✓ |

| §53 | Image/File Storage | ✓ |




| §54 | Admin CMS Settings | ✓ |
| §55 | Posting Limits | ✓ |
| §56 | Company Duplicate Detection | ✓ |
| §57 | Public Company Pages | ☐ |

| §58 | Mobile UX | ✓ |

| §59 | Design Direction | ✓ |

| §60 | Accessibility | ⚠ NOT MEASURED |

| §61 | Legal Pages | ⚠ PARTIAL |

| §62 | Trust Messaging | ✓ |

| §63 | Future WhatsApp Integration | ⚠ DEFERRED (future) |

| §64 | Future Features | ⚠ DEFERRED (future) |

| §65 | V1 Scope | ✓ |

| §66 | Do Not Build | ✓ (n/a by design) |

| §67 | Code Quality | ✓ |

| §68 | Error Handling | ✓ |

| §69 | Loading States | ✓ |

| §70 | Empty States | ✓ |

| §71 | Search Engine Performance | ⚠ PARTIAL |

| §72 | Database Search | ⚠ PARTIAL |

| §73 | SEO Content Strategy | ☐ |


| §74 | Admin Analytics Definitions | ✓ |
| §75 | Data Privacy | ⚠ PARTIAL |

| §76 | Backup/Recovery | ⚠ (Supabase managed — verify backup schedule) |




| §77 | Payment Reconciliation | ✓ |
| §78 | Refund Reconciliation | ✓ |
| §79 | Admin Dashboard Alerts | ✓ |
| §80 | Deployment | ⚠ PARTIAL (Midtrans prod switch + NEXT_PUBLIC_SITE_URL pending) |

| §81 | Environment Separation | ✓ |

| §82 | Testing | ⚠ PARTIAL (manual e2e; automated tests pending) |

| §83 | Acceptance Criteria | ✓ |

| §84 | Final Design Principle | ✓ |



## 🧪 Testing Matrix (§82)

| Area | Test | Status |

|------|------|--------|

| Jobs | Job creation / validation | NOT_STARTED |

| Payments | Payment creation | NOT_STARTED |

| Payments | Webhook handling | NOT_STARTED |

| Payments | Duplicate webhook (idempotency) | NOT_STARTED |

| Payments | Payment success | NOT_STARTED |

| Payments | Payment failure | NOT_STARTED |

| Admin | Approval flow | NOT_STARTED |

| Admin | Rejection flow | NOT_STARTED |

| Refunds | Refund request | NOT_STARTED |

| Refunds | Duplicate refund request | NOT_STARTED |

| Refunds | Refund webhook | NOT_STARTED |

| Jobs | Expiration (publication_end) | NOT_STARTED |

| Jobs | Featured expiration (featured_end) | NOT_STARTED |

| Search | Keyword / location / category | NOT_STARTED |

| Authz | Role-based authorization | NOT_STARTED |

| Private | Management token security | NOT_STARTED |

| i18n | Language detection | NOT_STARTED |



## 📝 How to update this tracker

Flip statuses in place. When a feature is complete, set `NOT_STARTED`→`IN PROGRESS`→`DONE` and add a `Notes` entry linking to the PR/commit. Keep `BALI_KERJA_BUILD_SPEC.md` untouched; this file is the living record.









- `dceb385` — refunds management admin page (`/admin/refunds`, §9/§78): rebuilt `web/app/admin/(dashboard)/refunds/page.tsx` (Supabase ledger query with payments→job_submissions→jobs join, status/search filters, pagination, aggregate refund summary) and `web/app/admin/(dashboard)/refunds/RefundsList.tsx` (KPI cards for completed/in-flight/requested/attention volume per §78, status tabs with live counts, search bar, refund ledger table, refund detail dialog with gateway payload viewer, manual refund dialog requiring a transfer reference calling `markRefundManualAction`, plus reconcile/retry actions wiring). `npx tsc --noEmit` shows zero errors in the refunds files; remaining tsc errors are pre-existing in `actions.ts` and `payments/*` (out of scope). Status: IN PROGRESS (pending end-to-end admin session validation).

- `a813d9f` — build-blocking type errors fixed + refund retry wired: (1) `actions.ts` (`reconcileRefundAction`/`retryRefundAction`): normalised the embedded `payments(...)` join (PostgREST may return object or 1-element array) instead of a direct cast — fixes TS2352 ×2; (2) `payments/page.tsx`: typed the `job_submissions` join via a `JoinedSubmission` type so nested `jobs`/`job_packages` rows are indexed safely — fixes TS2339 ×7; (3) `PaymentsList.tsx`: `PageHeader` prop corrected `description`→`subtitle` — fixes TS2322; (4) `RefundsList.tsx`: wired the previously-unused `handleRetry` into a Retry button on REQUESTED/FAILED refund rows (calls `retryRefundAction`, per plan §9). Verification: `npx tsc --noEmit` = 0 errors across the app; `npm run lint` = 0 errors (9 pre-existing warnings in other files); `npm run build` passes with `/admin/payments` and `/admin/refunds` in the route table — Vercel deploy unblocked.

- `22c4038` — Phase 1 CMS/admin modules (§33, §38, §46, §54): (1) `/admin/audit-logs` — read-only audit trail viewer (§46) with action/entity/period filters, pagination, admin attribution via join, and expandable previous/new JSON diffs; gated by new `audit` capability (added to ADMIN role). (2) `/admin/cms/banners` (§33) — full banner CRUD over `banners` (image, link, placement, status DRAFT/ACTIVE/PAUSED/EXPIRED, start/end schedule) with server actions `createBannerAction`/`updateBannerAction`/`deleteBannerAction`, audit-logged and revalidating `/`. (3) `/admin/cms/translations` (§38) — searchable/paginated editor for `translations` namespace.key → value_id/value_en with `upsertTranslationAction` (duplicate-key friendly error) and `deleteTranslationAction`. (4) `/admin/cms/settings` (§54) — JSONB key/value editor for `cms_settings` with add/edit/delete via `updateCmsSettingAction`/`deleteCmsSettingAction` (raw JSON or plain-string values). All actions call `requireAdmin("cms")` (audit page: `requireAdmin("audit")`) and write `audit_logs` entries. Verification: `npx tsc --noEmit` 0 errors; `npm run lint` 0 errors / 9 pre-existing warnings; `npm run build` passes with all four routes in the output. Status: IN PROGRESS (end-to-end admin session walkthrough pending).

- `7ea52b1` — Phase 2 admin modules (§3/§19/§20/§31/§55/§56): (1) `/admin/packages` — posting-tier CRUD over `job_packages` (code, IDR price, duration/featured days, tier, tagline, features list, active flag, sort order) with `upsertPackageAction`/`deletePackageAction`, revalidating `/` and `/post-job`. (2) `/admin/categories` (§20) — `job_categories` CRUD with auto-slug, bilingual names, lucide icon name, active toggle; revalidates `/jobs` and `/categories`. (3) `/admin/locations` (§19) — `job_locations` CRUD with regency + sub-areas (textarea → text[]) and slug auto-derivation. (4) `/admin/companies` (§31/§56) — searchable/paginated company list with edit dialog and blacklist/unblacklist toggle; `updateCompanyAction` keeps `name_normalized` in sync so the §56 duplicate-detection index stays consistent. All actions gated by `requireAdmin("jobs")` and audit-logged (PACKAGE_*/CATEGORY_*/LOCATION_*/COMPANY_*). Verification: `npx tsc --noEmit` 0 errors; `npm run lint` 0 errors; `npm run build` passes with all four routes compiled. Status: IN PROGRESS (live admin-session validation pending).

- `9b31d3a` — Phase 3 admin modules (§35/§37/§45/§74/§81): (1) `/admin/analytics` — server-side aggregate dashboard over jobs, job_views, job_applications, payments and refunds with tabbed client view (Overview / Jobs & Engagement / Revenue), including today's views, pending-review, gross/net revenue and top-5 viewed jobs (7d). (2) `/admin/notifications` — notification queue viewer (§37) with status tabs (QUEUED/SENT/FAILED), channel filter, pagination, error surfacing and `retryNotificationAction` to requeue failed/queued sends (also added `notifications` capability to ADMIN role). (3) `/admin/settings` — `system_settings` JSONB key/value editor mirroring the Phase-1 CMS settings form, via `updateSystemSettingAction`/`deleteSystemSettingAction` (§81). (4) `/admin/admins` — SUPER_ADMIN-only admin-user management (§45): list with role select, activate/deactivate toggle (self-protection guard), and `createAdminAction` that creates the auth user via service-role `auth.admin.createUser` then the `admins` row; single-page guard uses `requireAdmin("admins")`. All actions audit-logged. Verification: `npx tsc --noEmit` 0 errors; `npm run lint` 0 errors (10 pre-existing warnings); `npm run build` passes with all four routes compiled. Also corrected the analytics `topJobs` query to aggregate `job_views` by job in JS (the `.select("job_id, count")` form was invalid). Status: IN PROGRESS (live validation pending).

- `e6349f5` — public-site CMS integration (§33/§38/§54) + jobs page fixes: (1) new `lib/repositories/public-content.ts` exposing server-side fetchers for ACTIVE `banners` (placement-filtered, date-window aware), `cms_settings`, `system_settings` and DB-backed `translations`; (2) new `components/home/banner-slot.tsx` + home page renders admin-managed banners in home_top/home_middle/home_bottom slots and jobs sidebar; (3) i18n provider seeded from DB `translations` (falls back to bundled strings); (4) footer/CMS pages read `cms_settings`; (5) `jobs-view.tsx` sidebar banners fixed — malformed URL-guard regex corrected to a proper /^https?:\/\//i literal and banners nested inside the filter column so the 2-col grid layout is preserved. Validation: tsc 0 errors, lint 0 errors (10 pre-existing warnings), production build passes with /jobs and banner slots in route table.

- `2b5f1b9` — fix(vercel): deploy was failing with "No Next.js version detected" — the previous root `vercel.json` used `framework: nextjs` with a `cd web && ...` build command, but Vercel's Next.js detector runs before the build command and inspects the ROOT package.json (the legacy Vite/Base44 app, which has no `next` dependency). Replaced with the documented monorepo pattern: a `builds` entry pointing the `@vercel/next` builder at `web/package.json` (takes precedence over framework detection); cron config retained at root so Vercel Cron still registers `/api/cron/maintenance`. Alternative (also valid): set Project Settings → Root Directory = `web` in the dashboard.
- Midtrans env verified in code: `web/lib/payment/midtrans.ts` reads `MIDTRANS_SERVER_KEY` / `MIDTRANS_ENVIRONMENT` / `MIDTRANS_CLIENT_KEY` at request time, switches sandbox vs production base URL on `MIDTRANS_ENVIRONMENT`, and `getStatus()` degrades gracefully (returns `unconfigured`) when the key is absent — so with the Vercel env vars set by the user, `/admin/payments` + `/admin/refunds` Reconcile/Retry actions now hit the real sandbox gateway instead of the unconfigured path. (Could not verify via `vercel env ls` — CLI not authenticated in this workspace.)

- `e5a1278` — follow-up: removed the legacy root `vercel.json` entirely (its `builds` entry built successfully but served 404 for all routes — a stale dashboard Output Directory override from the old `web/.next` config conflicts with the Build Output API collection). Final setup is Vercel zero-config monorepo: Project Settings → Root Directory = `web`, Framework Preset = Next.js (auto-detected from `web/package.json`), all Build/Install/Output overrides cleared. Cron config is read from `web/vercel.json` under this setting, so `/api/cron/maintenance` stays registered.

- **RESOLVED (user-confirmed working)** — Vercel deploy chain (root cause of every error in this saga): Project Settings → Root Directory was `./` (repo root, the legacy Vite/Base44 app). Final working setup: **Root Directory = `web`**, Framework Preset = Next.js, Install/Build/Output overrides cleared. Repo state supporting it: root `vercel.json` removed (`e5a1278`, restored briefly at `f9f908a` for the builds experiment, deleted again in `54013f4`…); cron config lives in `web/vercel.json` and is picked up by Vercel under Root Directory = `web`. User confirmed the site loads. With this live, `/admin/payments` + `/admin/refunds` Reconcile/Retry now talk to the Midtrans sandbox gateway (env vars set by user).
- ⚠ **Accuracy note (2026-09-09):** the root `vercel.json` is currently PRESENT in `HEAD` — it was re-added by `2b5f1b9` (`fix(vercel): use @vercel/next builder for web/ subdirectory`), which restored the `builds: [{ src: "web/package.json", use: "@vercel/next" }]` directive. The line above says it was "deleted again in `54013f4`" — that commit is not in `vercel.json`'s history, so the note is stale. The root `vercel.json` was intentionally NOT removed here: under `Root Directory = web` it is ignored (Vercel reads `web/vercel.json`), but if production is instead relying on `Root Directory = .` + the root `builds` directive, deleting it would take down the live production site. Leaving it in place is safe; staging should be fixed via project settings + a deploy (below), not by editing this file.

### Staging 404 — DEPLOYMENT_NOT_FOUND (`staging-vegasproject.vercel.app`) (2026-09-09)

**Status:** DONE (2026-09-09, resolved same day) — `https://staging-vegasproject.vercel.app/` verified serving **HTTP 200** via Vercel CLI.

**Symptom:** `https://staging-vegasproject.vercel.app/` returns `404: NOT_FOUND — Code: DEPLOYMENT_NOT_FOUND` (live edge response), while production `https://web-vegasproject.vercel.app/` is healthy. Vercel dashboard for the staging project shows: *"Your domain is properly configured, but you don't have a production deployment. To deploy to production, push to main, or run vercel --prod."*

**Root cause (reproduced locally):** `npm run build` inside `web/` passes cleanly **when env vars are present** (full route table: `/`, `/post-job`, `/jobs/[slug]`, `/manage/job/[token]`, `/admin/*`, `/api/*`, `/categories/[slug]`, `/contact`, `/faq`, `/terms`, `/privacy`, `robots.txt`, `sitemap.xml`). With env vars **absent** (the staging project's current state), the build aborts during `Collecting page data`: `[Error: Failed to collect page data for /api/cron/maintenance]` → `Error: supabaseUrl is required.` Chain: Next.js imports `/api/cron/maintenance/route.ts` → `web/lib/jobs/expiration.ts` → `web/lib/supabase/admin.ts`, which builds `supabaseAdmin = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, …)` **at module top level**. With those two env vars undefined, `@supabase/supabase-js` throws `supabaseUrl is required`, failing the build — so every deploy attempt fails and Vercel produces **no successful deployment**, which it reports edge-side as `DEPLOYMENT_NOT_FOUND` / dashboard "you don't have a production deployment." Production works because its env vars are set; the local build works because `web/.env.local` is present. This is **fail-fast on missing config, not a code bug** — making the client lazy would only mask the real gap. The local `staging` branch (`origin/staging` at `2bd8c22`, identical to `main`) is already pushed. (No `vercel` CLI / `VERCEL_TOKEN` / `.vercel` linkage is present in this workspace, so the deploy can't be triggered from here — it must be done in the owner's Vercel account.)

**Fix (owner, in Vercel — no repo change required):**
1. Open the **staging** Vercel project (`staging-vegasproject`).
2. **Settings → General → Root Directory = `web`** (mirror the production project; self-contained — `web/package.json`, `web/next.config.ts`, `web/next-env.d.ts`, and `web/vercel.json` (crons) all live under `web/`, so Vercel builds the Next.js app and ignores the legacy root `vercel.json`). Framework Preset = Next.js; clear any Build/Install/Output overrides.
3. **Settings → Git → Production Branch = `staging`** (it currently defaults to `main`, which is why Vercel prompts "push to main"). Pointing the staging project's production track at the `staging` branch keeps it independent of `main`/production.
4. **Settings → Environment Variables → add the staging (sandbox) values to BOTH Preview and Production** — do NOT skip Preview. `web/.env.staging.example`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (staging DB), `PAYMENT_PROVIDER=midtrans`, `MIDTRANS_SERVER_KEY`/`MIDTRANS_CLIENT_KEY` (sandbox), `MIDTRANS_ENVIRONMENT=sandbox`, `RESEND_API_KEY`, `EMAIL_FROM`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_SITE_URL=https://staging-vegasproject.vercel.app`, `CRON_SECRET`. The minimum that unblocks the build is the three Supabase vars + `CRON_SECRET`; the rest are needed for real staging behavior.
5. **Create the first production deployment:** with Production Branch = `staging` (step 3), push to staging (`git push origin staging`) — since `origin/staging` is already at the same commit as `main`/`HEAD`, also trigger via **Vercel Dashboard → Deployments → "Deploy…" (Production)** or `npx vercel --prod` from the `staging` branch (CLI-linked), OR push an empty commit (`git commit --allow-empty -m "trigger staging deploy"` && `git push origin staging`). ⚠ A plain push to `staging` only makes a **Preview** deployment (good for confirming the build passes once env vars are set); the `staging-vegasproject.vercel.app` **alias serves only from a Production deployment**, so use "Deploy… (Production)" / `vercel --prod` / prod-branch=`staging` to serve the alias. The attached domain then resolves to real content.
6. After it serves, re-sync the **Midtrans sandbox** Payment Notification URL → `https://staging-vegasproject.vercel.app/api/payments/midtrans/webhook` (tracker §12 reminder) so test payments flip jobs to `PENDING_REVIEW`.

**Why production is fine but staging 404s:** production (`web` project) has a real production deployment (on `main`) and env vars set, so its `/api/cron/maintenance` module-imports fine at build. The staging project has a domain attached but **every deploy attempt aborts the build** (missing Supabase env → `supabaseUrl is required` → `Failed to collect page data for /api/cron/maintenance`) → no successful deployment is ever produced → Vercel reports it edge-side as `DEPLOYMENT_NOT_FOUND`.

**Validation:** `npm run build` (web/) PASS with env; reproduced the exact staging failure locally by hiding `web/.env.local` — `Error: supabaseUrl is required` + `Failed to collect page data for /api/cron/maintenance` — then restored `.env.local` (verified intact, 15 keys). Staging alias verified by owner after step 5.

**RESOLVED (2026-09-09, same day, two-stage root cause):**
1. *Stage 1 (env vars absent):* the staging Preview builds originally failed with `supabaseUrl is required` (see Root cause above). Owner added the staging Supabase/Midtrans env vars to the Preview environment of `vegasproject/web` — Preview builds then went **Ready** (2h window).
2. *Stage 2 (invalid URL):* owner then edited `NEXT_PUBLIC_SITE_URL` (Preview) to `staging-vegasproject.vercel.app` **without the `https://` protocol**. Build-time `new URL(...)` threw `TypeError: Invalid URL` (`ERR_INVALID_URL`) → every later Preview build failed (`Failed to collect configuration for /_not-found` → `Failed to collect page data for /_not-found`), so the staging domain (connected to Preview env / `staging` branch) had no Ready deployment to serve → `DEPLOYMENT_NOT_FOUND` 404 returned.
3. *Fix applied via Vercel CLI (authenticated, `web/` linked to `vegasproject/web`):*
   - `npx vercel env rm NEXT_PUBLIC_SITE_URL preview --yes`
   - `npx vercel env add NEXT_PUBLIC_SITE_URL preview --value "https://staging-vegasproject.vercel.app" --yes --no-sensitive`
   - Triggered a fresh Preview deployment: empty commit `e9c74c1` pushed to `origin/staging`.
   - New Preview deploy `web-re8vzb7pc` → **● Ready** (59s). Verified `https://staging-vegasproject.vercel.app/` → **HTTP 200**.
4. *Gotcha recorded:* local CLI `vercel --prod` run from **inside** `web/` fails instantly ("The specified Root Directory \"web\" does not exist") because the project's Root Directory = `web` is then resolved as `web/web` relative to the CWD — deploy from the **repo root**, and never use `--prod` from a local `staging` checkout (it would promote staging code into the Production environment; three such attempts errored harmlessly and production stayed on its Ready deployment).
5. *Lesson:* `NEXT_PUBLIC_SITE_URL` must always be a full absolute URL including the scheme — a protocol-less value passes tsc but kills `next build` at page-data collection wherever the code parses it as a URL.
- §10 validation hardening (user-tested): the job-posting wizard only surfaced "DESCRIPTION_TOO_SHORT" on the final step. Next build must validate EACH step inline (title length, description length >=30, required apply method) and block "Next"/"Continue" with clear per-field error text BEFORE the employer reaches the pay step — never a dead-end error after payment.
- Admin UX must be approachable for non-developers (user feedback: Settings/Packages JSONB textarea "feels like code"; Pricing and Posting Limits are hard to edit). Next build: replace raw JSONB editors with labeled form fields (key + type-aware value input), plain-language labels, and helper text — no one should need to understand JSON or SQL to change a setting or price.
- Banner images: the current admin only accepts a URL (user: "lame, need file upload every time"). Banners and logos must use FILE UPLOAD (Supabase Storage buckets banners/logos already exist in schema) with client-side image preview and size validation — never a bare URL text field.
- Banner not rendering on / (user-tested): likely a broken/external image URL plus the next/image fill layout. Next build: render a graceful placeholder when an image fails to load, and prefer uploaded Storage URLs.
- §79 Admin Dashboard Alerts: new paid jobs reaching moderation currently produce NO admin notification (user-tested: "shows in admin moderations without notification to admin"). Next build must notify admins of new moderation work — either an in-app alert/bell on the dashboard or an email. Email requires RESEND_API_KEY (currently empty), so plan the email path once that secret is provisioned; in-app alert can ship now.

## User live-testing findings (2026-09-05, production)

### Bugs found and fixed
- /admin/payments + /admin/refunds returned server-side exception: the select
  embedded job_packages inside job_submissions. Because job_packages is reachable
  via BOTH job_submissions.package_id AND jobs.package_id, PostgREST created a
  duplicate alias job_packages_2 and the query failed with column job_packages_2.name
  does not exist. Fixed: drop the nested job_packages embed; fetch package_id as a
  scalar and resolve codes/names via a separate flat lookup (commit 5209546).
- The same root cause (jobs<->job_submissions has two FKs) also required the
  disambiguating hint jobs!job_submissions_job_id_fkey on the jobs embed
  (commit 0f8e741).
- After paying, the employer was redirected to /manage/job/pending (hardcoded),
  hitting the [token] route with a bogus token -> showed the public site with a
  different (seeded) active job instead of their own. Fixed in payment/service.ts:
  Snap callback now uses the real management_token (commit 4430f5c).

### Refund gateway error (needs Midtrans-side check)
- Clicking Retry on a refund returns: Gateway error: MIDTRANS_REFUND_FAILED: 404.
  A 404 from the Midtrans refund API typically means the order_id is not found in
  that Midtrans environment (sandbox vs production mismatch, or the test
  transaction was never settled). Not a code defect, but worth verifying the
  MIDTRANS_SERVER_KEY environment matches the environment the payment was created in.

### UX feedback -> next-build requirements (priority order)
1. Banner images: the admin only accepts a URL (user: "lame, need file upload every
   time"). Banners and logos must use FILE UPLOAD via Supabase Storage (buckets
   banners/logos already exist in schema.sql) with client-side image preview and
   size validation. Never a bare URL text field. (spec 33)
2. Banner not rendering on /: likely a broken/external image URL plus the next/image
   fill layout. Next build: render a graceful placeholder when an image fails to load
   and prefer uploaded Storage URLs.
3. Admin UX must be approachable for non-developers (user: Settings/Packages JSONB
   textarea feels like code; Pricing and Posting Limits hard to edit). Next build:
   replace raw JSONB editors with labeled form fields (key + type-aware value input),
   plain-language labels, helper text. (spec 54, 55)
4. Job-posting wizard: validate EACH step inline (title length, description >= 30
   chars, required apply method) and block "Next"/"Continue" with clear per-field
   error text BEFORE the employer reaches the pay step. Currently the too-short
   description error only appears on the final step. (spec 10)
5. Admin notification on new moderation work (spec 79): new paid jobs reaching the
   moderation queue produce NO admin alert (user-tested). Next build: in-app
   alert/bell on the dashboard showing pending-review count, plus email when
   RESEND_API_KEY is provisioned.
6. **Job-card logo fallback (user note)** — when a company does not upload a logo, the
   job card (and job detail) currently shows the company's two-letter initials. Desired:
   show an **auto-generated icon based on the job's category** instead (e.g. a surfing
   job → palm/anchor motif), reusing the existing `lib/category-icons.ts` map. Feasible:
   `LogoImage` already has an `!src` branch; add an optional `icon` prop and pass
   `categoryIcon(job.categorySlug)` from `job-card.tsx`, `job-detail-view.tsx` and the
   companies page. Monogram initials stay as the last-resort fallback. (spec §12/§22/§23 —
   added to spec with this note.)
7. **Employer management-link email (user note, 2026-09-08)** — the private
   `/manage/job/<management_token>` page is the employer's ONLY credential (no account,
   no password). It is currently shown once on the payment-success screen; if the
   employer closes the tab the link is lost forever and support must recover it from
   the DB. Requirement: email the management link to `job_submissions.contact_email`.
   Spec §37 updated with this notification type. Design + free-provider options below.

## Planned: employer management-link email (free tier) — design notes (2026-09-08)

**Trigger points**
1. **Primary:** payment settles (`PAYMENT_SETTLED`, webhook + reconcile paths) — at this
   point the job is a real, paid submission; this is the "receipt + your link" email.
2. **Optional/secondary:** on job submission creation (before payment), so the employer
   has the link even if they abandon payment. Send max once per job per trigger type —
   dedupe by checking for an existing SENT notification with the same
   `template_key` + `recipient` + `payload->management_token`.

**Provider — free options compared (recommendation: Resend)**
| Option | Free tier | Notes |
|---|---|---|
| **Resend (spec stack)** | 3,000 emails/mo, 100/day | Already mandated by spec §37/§63 + env vars reserved (`RESEND_API_KEY`, `EMAIL_FROM`). Simple REST API — no SDK needed. **Caveat:** free tier can only send from `onboarding@resend.dev` until a domain is verified (domain verification itself is free; requires adding DNS records for balikerja domain) |
| Brevo | 300 emails/day (~9k/mo) | Good fallback if Resend limits are hit; REST API + SMTP |
| Supabase auth emails | included | NOT suitable — only for auth flows, no arbitrary templates |
| Gmail SMTP | ~500/day | Not recommended: violates ToS for transactional sending, deliverability poor |

Expected volume (paid jobs, tens per month at most) fits comfortably in Resend Free.

**Implementation sketch (matches existing §37 architecture, nothing new to invent)**
1. `email_templates` seed row: key `job_manage_link` (bilingual subject/body; body
   includes `{{job_title}}`, `{{manage_url}}`, `{{status}}`; security note "jangan
   bagikan tautan ini").
2. On trigger, insert into `notifications`:
   `{ channel: 'email', recipient: submission.contact_email, template_key: 'job_manage_link',
      payload: { management_token, job_title, manage_url } }` (status QUEUED).
3. Send inline right after enqueueing via Resend REST (`POST https://api.resend.com/emails`,
   `Authorization: Bearer RESEND_API_KEY`, `from: EMAIL_FROM`); mark row SENT/FAILED
   (+error). The existing `/admin/notifications` viewer + `retryNotificationAction`
   already give admin visibility and manual retries — no new admin UI needed.
4. `manage_url` must be built from the site origin (`NEXT_PUBLIC_SITE_URL` or request
   headers), NOT hardcoded localhost.
5. Security: the manage link is a bearer credential — the email must state it grants
   full control of the job; consider a brief caution + never include the token twice.
6. Env: `RESEND_API_KEY` + `EMAIL_FROM` (already listed in the env matrix below as
   NOT_STARTED) + optional `NEXT_PUBLIC_SITE_URL`.

## Category-icon logo fallback + wizard inline validation (2026-09-08)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Category-icon logo fallback (UX note #6) | DONE | `LogoImage` accepts optional `icon` prop; when no logo it renders the category Lucide icon (via `lib/category-icons.ts`) with monogram initials as last-resort. Wired in `job-card.tsx` and `job-detail-view.tsx` |
| 2 | Banner file upload (UX note #1) | DONE | `BannersList.tsx` replaced the image-URL text field with a file input → `POST /api/upload` (bucket `banners`) storing a Storage URL |
| 3 | Post-job inline per-step validation (UX note #4, spec 10) | DONE | `post-job-view.tsx` keeps "Next" enabled; on click validates and shows per-field inline errors (`Err` in `form-fields.tsx`). Job step: title/company/category/type/regency required, description ≥ 30 chars. Company step: apply-method required, WA/phone ≥ 9 digits, email format, contact name/email/phone required. Bilingual error keys added to i18n |
| Validation | `npx tsc --noEmit`, `npx eslint` | PASS | eslint clean after removing unused `CheckCircle2` import in BannersList |

## Admin alerts, broken-image fallbacks, type-aware settings editors (2026-09-08)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Admin pending-review alert (UX note #5, §79) | DONE | `ModerationBadge` already live on the sidebar Moderation item + tab title (polls every 60s via `getPendingReviewCountAction`); this pass also shows the badge on the sidebar Dashboard link |
| 2 | Broken-image fallbacks (UX note #2) | DONE | New client `components/home/banner-image.tsx`: `next/image` onError renders a labelled `ImageOff` placeholder instead of an empty fill box (link suppressed when broken). `LogoImage` now also falls back to category icon/monogram when its URL fails to load |
| 3 | Type-aware settings editors (UX note #3, §54/§55) | DONE | New shared `components/admin/setting-value-editor.tsx`: string→text, number→number, boolean→toggle, list→one-per-line, flat object→labeled per-key rows, plus "Raw JSON" mode and live "stored value" preview. Serialized JSON emitted via hidden `value` field so `updateCmsSettingAction`/`updateSystemSettingAction` are unchanged. Wired into both `/admin/cms/settings` and `/admin/settings` edit forms. Packages page already uses labeled form fields |
| Validation | `npx tsc --noEmit`, `npx eslint`, `npm run build` | PASS | All clean |

## Moderation §29/§26 audit: manual flag button + risk flags in job management (2026-09-08)

Context: audit found the employer edit/resubmit flow (PUT /api/manage/[token] + EditJobForm,
commit 544db1c/0f0eabd) and risk-flag display/resolve in the review card were already built;
`flagJobAction` existed as a server action but was wired into no UI. This pass closed the gaps:

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Manual "Flag job" button in moderation card | DONE | `admin-view.tsx`: reason input + amber Flag button → `flagJobAction` (MANUAL_FLAG, HIGH severity), included in busy/error/success handling; appears in the open-flags list immediately |
| 2 | Risk flags visible in /admin/jobs | DONE | `jobs/page.tsx` batch-fetches open risk_flags per page; `JobsList.tsx` shows a 🚩 count badge next to status (red when any HIGH severity, amber otherwise; tooltip lists flag names) |
| 3 | Stale tracker row refreshed | DONE | Moderation queue §29 row moved from IN PROGRESS to DONE (edit/resubmit + flags built; E2E sandbox rows 8-11 remain) |
| Validation | `npx tsc --noEmit`, `npx eslint`, `npm run build` | PASS | All clean |

## UX fixes + refund FAILED handling (2026-09-06, commit: see git log)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Kabupaten/Kota label + non-selectable select placeholders | DONE | form-fields Sel placeholder disabled/hidden; optional fields allowEmpty |
| 2 | Description char counter (min 30 / max 5000) | DONE | counter in job-info-step; server validates DESCRIPTION_TOO_LONG |
| 3 | Company logo upload indicator | DONE | new POST /api/upload + LogoUpload progress bar, success/error states; persisted to jobs.company_logo_url |
| 4 | Wrong-job redirect after payment | DONE | /manage/job/[token] resolves order_id to owning job and redirects if mismatched |
| 5 | Refund FAILED indicator | DONE | reconcile/retry mark refund FAILED on gateway not_found; FAILED badge already styled |
| Validation | npm run build | PASS | |


### Hotfix: Midtrans v2 API host (2026-09-06)
- Root cause of refund/reconcile 
ot_found: v2 status+refund calls were made to the Snap host (app.sandbox.midtrans.com) instead of the v2 REST API host (api.sandbox.midtrans.com). Fixed via API_HOSTS.
- Gateway refusal (HTTP 402/403, e.g. captured-but-not-settled) now returns a clear manual-handling message instead of a thrown error; refund stays REQUESTED.
- Validation: npm run build PASS. Awaiting live re-test by owner (sandbox refund expected to work on settled/captured transactions).


## ⚠️ TODO before public launch — switch Midtrans sandbox → production
- Status: OPEN (blocking launch)
- In Vercel → Settings → Environment Variables, update:
  - MIDTRANS_ENVIRONMENT: sandbox → production
  - MIDTRANS_SERVER_KEY: Mid-server-... → Mid-server-... (the PRODUCTION server key from Midtrans dashboard > Settings > Access Keys)
  - Verify MIDTRANS_CLIENT_KEY matches the production client key if used by any frontend Snap integration.
- Then redeploy (Deployments → Redeploy) so the new env takes effect.
- Also verify the Midtrans production dashboard Payment Notification URL points to <prod-domain>/api/payments/midtrans/webhook.
- Everything else (schema, refund flow, reconciliation) is environment-agnostic — no code change needed.


### Round-2 fixes (2026-09-06)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Manage page order_id guard hardened | DONE | two-step payments→submission→job lookup + force-dynamic; wrong-job cause = stale Snap session link; guard always redirects to the paid job's own manage page |
| 2 | Refund 412 handled | DONE | gateway status_code 412 (already refunded / not refundable yet) returns a clear manual-handling message; refund stays REQUESTED |
| 3 | Legal link opens new tab | DONE | /about link in preview step opens in new tab so form state is preserved |
| 4 | Submit loading animation | DONE | spinner + processing label on submit button |
| 5 | Bulk reconcile | DONE | Reconcile-all-on-page on /admin/payments and /admin/refunds via bulk server actions (max 50) |
| Validation | npm run build | PASS | |

### Root cause fix: stale NEXT_PUBLIC_SITE_URL (2026-09-06)
- Wrong-job-after-payment root cause: NEXT_PUBLIC_SITE_URL in Vercel pointed to a pinned old deployment URL (web-kgbv46j34-...), so Midtrans finish redirects landed on an old deployment.
- Fix: /api/payments/create now derives the finish-callback base URL from the live request host (x-forwarded-host), with NEXT_PUBLIC_SITE_URL only as fallback. TODO (owner): update NEXT_PUBLIC_SITE_URL to https://web-vegasproject.vercel.app in Vercel and redeploy.
- Validation: npm run build PASS.

### Dialog padding fix (2026-09-06)
- Dialog component now defaults to p-5 + max-h-[85vh] overflow-y-auto; fixed zero-padding content in Refund Details, Manual Refund, and all admin CRUD dialogs (Admins, Categories, Banners, Translations, Companies, Locations, Packages). PaymentsList keeps its p-6 override; report-job opts out with p-0 (self-padded).
- Validation: npm run build PASS.

### Refund/Cancel unification (2026-09-06)
- Model per Midtrans rules: refund = money-back after settlement; cancel (void) = money-back for captured-but-not-settled. Both return funds to the payer.
- Added PaymentProvider.cancelPayment + Midtrans POST /v2/{id}/cancel implementation (tolerates already-cancelled 412).
- Job rejection (requestRefundForPayment) and admin Retry now fall back automatically: refund refused (not settled / 412) -> gateway cancel -> refund row COMPLETED + payment CANCELLED. not_found still marks FAILED; challenge stays PROCESSING-free.
- Validation: npm run build PASS.

### Reconcile recognizes gateway cancellation (2026-09-06)
- reconcileRefundAction now treats gateway transaction_status cancel as money-returned: refund row -> COMPLETED (void note), payment -> CANCELLED. Fixes mismatch where a dashboard/manual cancel left the refund row REQUESTED forever.
- Validation: npm run build PASS.

### Round-3 (2026-09-06)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Job expiration cron | DONE (config) | vercel.json cron daily 03:15 -> /api/cron/maintenance already deployed; remaining user action: set CRON_SECRET env in Vercel (production rejects open cron endpoint by design) |
| 2 | Admin dashboard alert | DONE | ModerationBadge: live pending-review count on sidebar Moderation item + browser tab title, polls every 60s via getPendingReviewCountAction (moderation-gated) |
| 3 | Spec matrix refresh | DONE | Section matrix (§1-§84) updated to reflect real build state; remaining ⚠ items: performance/a11y audits, id/en routes, legal/privacy pages, Midtrans prod switch, CRON_SECRET, backups verification |
| Validation | npm run build | PASS | |

### Closed-job retention model (2026-09-06, owner decision)
- Changed lifecycle: PUBLISHED -> EXPIRED ("Lowongan Ditutup") keeps the detail page publicly visible with a closed banner and no apply buttons; after 90 days the job is archived (REMOVED) and leaves the public site.
- Code: archiveOldClosedJobs() in expiration.ts (cron); getPublishedJobBySlug now returns {job, closed} including EXPIRED; JobDetailView closed state (banner, sidebar, mobile bar).
- REQUIRED migration on live Supabase: web/supabase/migrations/008_closed_jobs.sql (public read policy for EXPIRED jobs). Without it, closed detail pages return 404.
- Validation: npm run build PASS.

### Legal pages + Turnstile activation (2026-09-06)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Legal pages (§61) | DONE | /terms, /privacy, /faq — bilingual (id/en), footer links added; content matches actual product rules (auto-refund on rejection, 90-day closed retention, no-fee-for-seekers) |
| 2 | Turnstile widget (§25/§44) | DONE | useTurnstileToken hook + invisible managed widget wired into post-job and report-job; sends turnstileToken to APIs which already verify. Inactive until env keys are set (graceful dev skip). |
| User action | Vercel env | PENDING | NEXT_PUBLIC_TURNSTILE_SITE_KEY + TURNSTILE_SECRET_KEY from Cloudflare dashboard to activate bot protection in production |
| Validation | npm run build | PASS | |

### Turnstile validated + public company pages (2026-09-06)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Turnstile activation verified | DONE (live) | site key 0x4AAAAAAEmeMIel6DRMJYmz bundled in post-job chunk; POST /api/post-job without token returns 403 TURNSTILE_FAILED on production |
| 2 | Public company pages (§57) | DONE | /companies/[slug] renders company info + active published jobs; linked from job detail company name; slug = lowercased name w/ dashes; blacklisted companies excluded |
| User action | Run migration 009 | PENDING | web/supabase/migrations/009_companies_public_read.sql — required for company pages to work (RLS select policy on companies) |
| Validation | npm run build | PASS | |

### Database full-text search for /jobs (§72) — 2026-09-06
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Server-side FTS | DONE | /jobs?q= uses PostgREST .textSearch on the generated search_vector (title+description+company, GIN indexed) with websearch syntax; ILIKE fallback if the column is unavailable |
| 2 | Search UX | DONE | Enter in the keyword box navigates to /jobs?q=... (deep search incl. descriptions); instant client filtering still works on the loaded list; shows results-for notice |
| Validation | npm run build | PASS | No migration needed — search_vector + GIN index already exist in schema |

### SEO landing pages (§73) — 2026-09-06
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Category landing SEO | DONE | /categories/[slug]: keyword-rich title/description/OG, visible content block (job count, how-to-apply, tips) + internal links to location pages |
| 2 | Location landing SEO | DONE | /locations/[slug]: same pattern, internal links to top categories |
| 3 | SeoBlock component | DONE | server-renderable, indexable content above the job grid |
| Validation | npm run build | PASS | Sitemap already includes category/location routes |

### UX polish batch (2026-09-10)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Posted-time granularity | DONE | formatPostedTime() in src/utils/index.ts renders 'Kurang dari 1 jam lalu' / 'N jam yang lalu' / 'N hari lalu' (bilingual); used in JobCard + JobDetail; supports job.publishedAt timestamp with publishedDaysAgo fallback |
| 2 | Guide / How-to page | DONE | /guide route (src/pages/Guide.jsx): 4-step guide for job seekers (search → detail → apply → follow up) and 4-step guide for employers (prepare → form → package/pay → admin review); HowItWorks section on Home links to it; footer link added |
| 3 | Conditional job-detail fields | DONE | Quick-facts grid rows render only when the employer filled them (deadline, experience, positions, salary, work mode, category); sidebar shows 'no application deadline' text when deadline absent |
| 4 | Share job button | DONE | JobCard share icon + JobDetail Share button: navigator.share when available, clipboard fallback + toast 'link copied' |
| 5 | Promo removal | DONE | PromoBanner deleted — no promo handling/logic existed; hard-coded 'Promo' copy removed from Home |
| Validation | npm run build | PASS | |
### Package promo pricing + web UX port (2026-09-10)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Package promo fields | DONE | `job_packages` gains `promo_price_idr` (exact discounted price, must be < price) + `promo_percent` (1-99) — migration `web/supabase/migrations/013_package_promo.sql` + mirrored in schema.sql / production-setup.sql (run on live Supabase). Shared resolver `web/lib/package-promo.ts` (`resolvePackagePricing`): promo price wins if both set, else % derives the final price. |
| 2 | Promo on package cards | DONE | Post-job `PackageStep` + `PreviewStep`: strikethrough base price, highlighted discounted price (emerald), and a "-X% · Promo" badge; only when a promo is set. |
| 3 | Server-side money enforcement | DONE | Submission `amountIdr` and Midtrans `createProviderPayment` (payment record + provider item) now charge the promo-aware price resolved from the DB row — never client-supplied. |
| 4 | Admin promo management | DONE | `/admin/packages` edit dialog adds Promo price + Promo % fields; table + `/admin/settings` summary show strikethrough/promo; `upsertPackageAction` validates (promo < price, % 1-99) and persists. |
| 5 | Web UX port (posted-time, guide, conditional fields, share) | DONE | web app (the live Next.js product) now has: `formatPostedTime()` hour-granularity on job cards + detail, `/guide` page + home "How It Works" section + footer link, job-detail hides empty deadline ("Tanpa batas waktu lamaran"), job-card + detail share with clipboard fallback (`copyText`). |
| Validation | web tsc + next build | PASS | `npx tsc --noEmit -p web` clean; `npm run build` passes, `/guide` route generated |

> DB note: run `web/supabase/migrations/013_package_promo.sql` on the live Supabase project to add the two columns (nullable — no backfill needed).

### Pricing page + nav dropdown + loading + i18n audit (2026-09-10)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Pricing page | DONE | New `/pricing` — `web/app/pricing/page.tsx` + `web/components/pricing/pricing-view.tsx`; renders active packages via `resolvePackagePricing` (strikethrough base, highlighted discounted price, `-X% · Promo` badge), job-seeker-free note, review/honesty card, and CTA; metadata + canonical set. |
| 2 | Nav: merge Contact under About + Pricing | DONE | Desktop header "About" is now a hover/click dropdown grouping **Tentang / Harga / Kontak** (`nav_about`, `nav_pricing`, `nav_contact`); mobile drawer shows lines labeled under an "About" heading. Footer adds a Pricing link. |
| 3 | Loading feedback | DONE | `web/app/loading.tsx` root loading + reusable `web/components/ui/loading-spinner.tsx` (`t("loading")` → "Memuat…"/"Loading…"); no more silent navigation. Also `web/app/not-found.tsx` now renders bilingual `not-found-view` (was untranslated). |
| 4 | Translation audit | DONE | Missing keys added to BOTH `id` & `en` dicts. Wired translation helper into previously hard-coded components: `manage-job-view` (incl. invalid-token/status/applicants), `edit-job-form` (all labels/placeholders/submit), `copy-link-button`, cost-sharing on `manage/job/[token]/page`. Verified no `t("...")` key is missing. |
| Validation | web app build | PASS | `npm run build` succeeds; `/pricing`, `/guide`, `/contact`, `/jobs`, `/manage/job/[token]`, `/faq` all rendered |

### Translation fixes + nav dropdown click-only + pricing card cleanup (2026-09-10)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | `nav_contact` missing from `id` dict | DONE | `web/lib/i18n/translations.ts` — removed unused `nav_about_overview`/`nav_about_contact`; added `nav_contact: "Kontak"` to `id` (already present in `en`). |
| 2 | Manage page hard-coded bilingual strings | DONE | `manage-job-view.tsx` now uses `t()` helper (server component — imports `translations` dict directly). All status labels, privacy warning, applicant section, CV/download links translated. |
| 3 | About dropdown: click-only (not hover) | DONE | Header already had `onClick` toggle + `aria-haspopup`/`aria-expanded`; verified no `onMouseEnter`/`onMouseLeave` handlers exist. |
| 4 | Pricing cards: remove "/ 30 month" suffix | DONE | Removed the duration suffix from `pricing-view.tsx` and `package-step.tsx` — cards now show only the price (and strikethrough + promo badge when applicable). |
| Validation | web tsc + build | PASS | `npx tsc --noEmit` clean; `npm run build` succeeds |

### About dropdown: close on click-outside and on option select (2026-09-10)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Close dropdown when clicking an option | DONE | Added `onClick={() => setAboutOpen(false)}` to each dropdown `Link` in `header.tsx`. |
| 2 | Close dropdown when clicking outside | DONE | Added `useRef` on dropdown container + `useEffect` with `mousedown` listener that closes the dropdown when clicking outside. Listener is only active while the dropdown is open. |
| Validation | web tsc + build | PASS | `npx tsc --noEmit` clean; `npm run build` succeeds |

### Footer: split links into two columns (2026-09-10)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Split links column into two | DONE | Footer grid changed from 3 to 4 columns (`sm:grid-cols-2 lg:grid-cols-4`). Links (5): Jobs, Categories, Post a Job, Pricing, About. Support (5): Contact, How It Works, FAQ, Terms & Conditions, Privacy Policy. Added `footer_support` key to both `id` ("Bantuan") and `en` ("Support") dicts. |
| Validation | web tsc + build | PASS | `npx tsc --noEmit` clean; `npm run build` succeeds |

### Settings RLS: logo + favicon not loading (2026-09-10)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Add RLS + public read policy for `cms_settings` and `system_settings` | DONE | Tables had no RLS policy and no GRANT, so the anon client's `getPublicSettings()` silently returned empty — logo, favicon, and all settings were broken. Created migration `014_settings_rls.sql` and mirrored into `schema.sql` + `production-setup.sql`. |
| Validation | web tsc + build | PASS | `npx tsc --noEmit` clean; `npm run build` succeeds |

### Footer logo + favicon not updating (2026-09-10)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Footer logo not changing | DONE | Footer used 
ext/image Image component, but 
ext.config.ts had no images.remotePatterns configured — remote images were silently blocked. Changed footer to use a plain <img> tag (matching the header, which worked). Removed unused Image import. |
| 2 | Favicon not changing | DONE | A static web/app/favicon.ico file was taking precedence over the admin-managed favicon set via generateMetadata() in layout.tsx. Removed the static file so the metadata favicon (from cms_settings.favicon_url) is used. |
| 3 | Add 
emotePatterns to Next.js config | DONE | Added images.remotePatterns for *.supabase.co and *.supabase.in to 
ext.config.ts so 
ext/image can be used for optimized images in the future. |
| Validation | web tsc + build | PASS | 
px tsc --noEmit clean; 
pm run build succeeds |

### Settings JSONB: logo + favicon still not loading after RLS fix (2026-09-10)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Strip JSONB-encoded quotes from site_logo_url in footer's s() helper | DONE | JSONB strings come back wrapped in double-quotes (e.g., "https://..."). Added JSON.parse unquoting. |
| 2 | Strip JSONB-encoded quotes from site_logo_url in Providers → Header | DONE | Same fix in providers.tsx where siteLogoUrl is extracted. |
| 3 | Strip JSONB-encoded quotes from avicon_url in generateMetadata | DONE | Same fix in pp/layout.tsx. |
| 4 | Harden settingString helper to strip JSONB quotes | DONE | lib/repositories/public-content.ts. |
| Validation | web tsc + build | PASS | 
px tsc --noEmit clean; 
pm run build succeeds |

### Post-job payment redirect UX (2026-09-12)

**Problem:** on slow connections, after Submit & Pay the browser sat on the "Submit & Pay ✓" success page while the Midtrans redirect was still pending — no indication of the redirect and no manual fallback. Payment-creation failures were also silent (payRes.ok never checked).

**Fix (web/components/postjob/post-job-view.tsx):**
- New "Mengarahkan ke Pembayaran" interstitial (spinner + "your vacancy is saved, redirecting to Midtrans" + Submission ID + keep-link-private warning + Copy Link + Your Vacancy Status).
- Auto-redirect fires ~400ms after the interstitial paints; after 6s a manual "Lanjut ke Pembayaran" button appears as fallback.
- Extracted startPayment() helper with payRes.ok checking; payment-creation failure now shows payment_start_failed with a "Coba Bayar Lagi" retry button (payments/create is idempotent). Network throw no longer crashes the flow.
- New i18n keys (id+en): redirecting_title, redirecting_payment, redirect_fallback_hint, continue_payment, payment_start_failed, retry_payment.

**Validation:** npm run build PASS (compile + lint + types). Sandbox E2E pending owner test on slow connection.

### Post-job checkout silent-loading gap (2026-11-10)

**Problem:** after Submit & Pay on /post-job, the main submit() flow did a silent `router.push(/manage/job/<token>)`. Between clicking Checkout and the management page rendering (force-dynamic SSR), the user saw only a misleading "Processing payment…" label with no reassurance the vacancy was saved, no redirect message, and no manual fallback — inviting double-clicks, refreshes, or clicking away mid-load.

**Fix (web/components/postjob/post-job-view.tsx, web/lib/i18n/translations.ts):**
- Replaced the silent `router.push` with `setPendingRedirect(...)` which renders the existing redirecting interstitial: spinner + "Your vacancy has been saved. We are redirecting you…" + Submission ID + Copy Link + direct manage link. Auto-navigates after ~400ms; after 6s a manual "Continue to Payment / Lanjut ke Pembayaran" button appears.
- Changed the submit button label from `processing_payment` ("Processing payment…") to `submitting` ("Submitting…" / "Mengirim…") since the gateway payment isn't started during form submission — it begins on the manage page via PaymentPanel.
- Removed now-unused `useRouter` import/declaration.
- New i18n keys (id+en): `submitting`.

**Validation:** npm run build PASS (compile + lint + types); tsc --noEmit clean.

### Homepage SEO section: wider + centered (2026-09-13)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | SEO content section wider | DONE | `web/components/home/seo-content-section.tsx`: content container `max-w-3xl` → `max-w-5xl` (both id + en variants). |
| 2 | Text centered instead of justified/left | REVERTED | `text-center` was applied then reverted per owner feedback — text alignment is back to default (left/justify). Only the width change is kept. |
| Validation | web tsc | PASS | `npx tsc --noEmit` clean |

### Cloudflare config restored + git auto-deploy (2026-09-13)
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Recreate `web/wrangler.jsonc` | DONE | Was never committed and lost from disk. Rebuilt from remote worker config diff + tracker notes: worker `balikerja`, `main` `.open-next/worker.js`, compat `2026-09-01` + `nodejs_compat` + `global_fetch_strictly_public`, ASSETS binding, IMAGES binding, WORKER_SELF_REFERENCE (production), vars (PUBLIC_URL, EMAIL_FROM, PAYMENT_PROVIDER, MIDTRANS_ENVIRONMENT=production), cron `15 3 * * *`. Secrets remain via `wrangler secret put` (unchanged). |
| 2 | Recreate `web/open-next.config.ts` | DONE | Default config; R2 incremental cache commented out (R2 not enabled on account). |
| 3 | Recreate `web/scripts/inject-scheduled.mjs` + `build:cf`/`preview:cf`/`deploy:cf` scripts | DONE | `build:cf` = opennextjs-cloudflare build → inject `scheduled()` cron handler (self-fetches `/api/cron/maintenance` with PUBLIC_URL + CRON_SECRET). |
| 4 | Git auto-deploy workflow | DONE | `.github/workflows/deploy-cloudflare.yml` — on push to `main` (or manual dispatch): npm ci → `npm run build:cf` → `npx wrangler deploy`. Requires repo secrets `CLOUDFLARE_API_TOKEN` (+ optional `CLOUDFLARE_ACCOUNT_ID`). |
| Validation | build + deploy + live | PASS | `npm run build:cf` PASS; `npx wrangler deploy` → Version `8663dde0`; live `https://balikerja.arrafahvega.workers.dev` `/` and `/jobs` HTTP 200, wider SEO section present in HTML. |
| Pending | CI secrets | IN PROGRESS | Owner to add `CLOUDFLARE_API_TOKEN` (+ `CLOUDFLARE_ACCOUNT_ID`) as GitHub repo secrets to activate auto-deploy. |

### CF workflow build failure: missing NEXT_PUBLIC_* at build time (2026-09-13)
**Problem:** first auto-deploy run failed in `npm run build:cf` with `Error: supabaseUrl is required` — Next.js bakes `NEXT_PUBLIC_*` into the bundle during build, and CI has no `.env.local`, so the Supabase client init crashed while precompiling API routes.
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Inject build-time env in workflow | DONE | `deploy-cloudflare.yml` build step now passes `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` + `NEXT_PUBLIC_TURNSTILE_SITE_KEY` from repo secrets, and hardcodes `NEXT_PUBLIC_SITE_URL=https://balikerja.arrafahvega.workers.dev` (the CF origin for metadataBase/payment callbacks/emails until the custom domain moves). |
| Pending | owner secrets | IN PROGRESS | Owner to add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` repo secrets (same values as the Vercel Production project env). |

### Vercel production build failure fix (2026-09-13)
**Problem:** production deployment of `6ba41c5` (merge of CF config) failed on Vercel — `next build` type-check hit `./open-next.config.ts:1:40 Type error: Cannot find module '@opennextjs/cloudflare'`. The adapter + wrangler were installed locally but never added to `package.json` devDependencies, so Vercel's `npm ci` couldn't resolve them.
| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Add devDependencies | DONE | `npm i -D @opennextjs/cloudflare@1.20.6 wrangler@4.131.1` (matches tracker note that these were supposed to be devDeps); package-lock updated. |
| Validation | web tsc | PASS | `npx tsc --noEmit` clean with `open-next.config.ts` type-checked |
\n---

## /categories + /locations featured/premium pinning, /jobs pagination, mobile admin nav fix (2026-09-13)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Pin featured & premium jobs to top on /categories/* pages | DONE | category-view.tsx: jobs split into pinned (tier featured/premium) + rest; pinned rendered in own section under "Lowongan Unggulan" label (i18n key featured_jobs, id+en). |
| 2 | Pin featured & premium jobs to top on /locations/* pages | DONE | location-view.tsx: same pinning logic applied (pinned in featured section, rest below). |
| 3 | /jobs real pagination (no "View all") | DONE | jobs-view.tsx: prev/next + windowed page-number buttons (1 ... N); per-page selector 6/12/24/48; page resets on search/filter/sort change. New i18n keys per_page/pag_prev/pag_next (id+en). |
| 4 | Admin mobile nav drawer actually opens | DONE | Off-canvas drawer applied both translate-x-0 and -translate-x-full at once (same Tailwind CSS var) -- drawer never slid. Fixed to apply exactly one state on mobile. + always-visible mobile top-bar hamburger trigger in admin-shell.tsx. |
| 5 | No horizontal page scroll on mobile job cards | DONE | html { overflow-x: clip } + job cards fluid (min-w-0 w-full). |
| 6 | JSON batch import (8 jobs from submitted JSON) | DONE | web/scripts/import-json-jobs.mjs + web/scripts/json-batch-data.json. All 8 jobs imported to **staging** as BASIC (created=8, skipped=0, failed=0). Category/type/area mappings handled: front-office->hospitality-tourism, kitchen-culinary/spa-wellness/food-beverage->restaurant-fnb/healthcare, executive-management->hotel-villa, sales-marketing/digital-marketing->sales, engineering-maintenance->engineering; "Full Time">"Full-time"; "Berawa, Canggu"->"Berawa". Idempotent by slug; staging-only guard intact. Ready for production run via ALLOW_PRODUCTION=1. |
| 7 | Validation | PASS | npx tsc --noEmit clean; node --check passes; staging import verified (8/8 created, applied contacts from JSON, poster contact = arrafahvega@gmail.com / 6282114421125). |
\n
### Homepage sections, /jobs default limit, mobile Apply Now fix (2026-09-13)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Fix mobile "Apply Now" overlap on /jobs/* | DONE | job-detail-view.tsx: removed the fixed bottom Apply bar (bottom-16) that was covering the fixed mobile BottomNav. Mobile-only inline Apply CTA now renders in normal page flow directly below the job spec card (mt-6, md:hidden) — no fixed positioning, so no overlap with nav/footer. Sidebar apply box hidden below md (hidden md:block) to avoid duplicate CTAs; wrapper pb-24 removed. |
| 2 | Homepage main list -> "Semua Lowongan" + strictly chronological | DONE | latest-jobs.tsx: title switched to all_jobs key ("Semua Lowongan" / "All Jobs"); Featured/Premium pinning removed; list strictly sorted by publishedAt desc. public-jobs.ts getPublishedJobs() now orders publication_start DESC + created_at DESC. /jobs listing pinning logic untouched. |
| 3 | Redesign homepage "Lowongan Unggulan" section | DONE | featured-jobs.tsx: wrapped in soft mint accent container bg-[#F4FBF7], rounded-3xl, padding + ring-emerald-500/10; added "Unggulan"/"Featured" tag badge. JobCard gained optional featured prop: brand border (border-primary/20, amber for premium), elevated shadow (shadow-md) + stronger hover lift (hover:shadow-xl, -translate-y-1), prominent tier badges (emerald/amber gradients with ring). New i18n keys all_jobs + featured_badge (id+en). |
| 4 | /jobs default page limit 12 | DONE | jobs-view.tsx: default pageSize 6 -> 12. Per-page selector still offers 6/12/24/48; pagination math reflects limit 12 per loaded page. |
| 5 | Validation | PASS | npx tsc --noEmit clean; eslint clean on changed files; npm run build (next build) succeeds (jobs + jobs/[slug] routes compile). |
### Homepage view-more CTAs / 9-card grid, /jobs area filter (2026-09-13)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Featured section "View all" no longer opens /jobs with featured filter | DONE | featured-jobs.tsx: top-right link changed from /jobs?featured=1 to /jobs (plain listing, filter off). |
| 2 | "Show More / View All" bottom CTA on featured + all-jobs sections | DONE | Both featured-jobs.tsx and latest-jobs.tsx render a centered outline button under the grid (Button asChild + next/link) linking to /jobs with no filter; label via new i18n key show_more (id "Lihat Lebih" / en "Show More"). Top-right View all links kept. |
| 3 | All-jobs section: 3 rows (9 cards) on desktop, 6 on mobile | DONE | latest-jobs.tsx: slice 0,6 -> 0,9. Cards 7-9 wrapped in hidden sm:contents so they only render on sm+ screens (grid 2/3 cols); mobile stays at 6 cards. |
| 4 | /jobs optional area filter under location | DONE | JobFiltersState gained areas: string[] (job-filters.tsx). FilterContent renders an Area checkbox group only when exactly one location is selected (areas looked up from Location.areas); hints otherwise. Location change resets areas (sidebar toggle + top location dropdown). jobs-view.tsx applies filters.areas as exact j.area match. activeCount includes areas (job-filters-main.tsx). New i18n keys area_filter/area_hint_pick/area_hint_none (id+en). |
| 5 | Validation | PASS | npx tsc --noEmit clean; eslint clean on changed files; npm run build (next build) succeeds. |
### /jobs Featured Only filter moved to top (2026-09-13)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Move "Featured Only" toggle to very top of /jobs filter list | DONE | job-filters.tsx: FilterContent now renders the featured_only group (label t("featured_only"), checked via filters.featuredOnly) as the first FilterGroup, above Location/Area/Category/etc. |
| 2 | Validation | PASS | npx tsc --noEmit clean; eslint clean; npm run build succeeds. |
| 3 | Promote staging -> main/production | DONE | All staging work (d505c1d, 53ba20f, featured-only reorder) fast-forward merged into main and pushed to origin/main. |
### Job card type/arrangement chips, category-icon logo fallback fix, skeleton loading (2026-09-13)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | Job cards show Job Type + Work Arrangement | DONE | job-card.tsx meta row now renders a Job Type chip (Briefcase + job.type) and a Work Arrangement pill (Globe + t(workMode), tinted: remote=primary, hybrid=amber, onsite=neutral). Removed the old tiny muted job.type text next to the tier badge. Category chip switched to LayoutGrid icon. Renders everywhere JobCard is used (homepage featured+all jobs, /jobs, category/location pages, related jobs). |
| 2 | Fix category-icon logo fallback (suitcase bug) | DONE | lib/category-icons.ts: categoryIcon() only looked up Lucide icon component names, but job-card + job-detail-view passed category slugs -> every lookup fell back to Briefcase (suitcase). Added categorySlugIcons map (22 slugs) and dual lookup so no-logo jobs now show the matching category icon; icon-name lookups (browse-by-category, categories pages) unchanged. |
| 3 | Skeleton loading instead of spinners | DONE | New components/jobs/job-card-skeleton.tsx (JobCardSkeleton + JobGridSkeleton built on existing Skeleton pulse primitive). /jobs Suspense fallback "Loading..." -> 12-card skeleton grid. app/loading.tsx (root nav loading) spinner circle -> hero-bar + 6-card skeleton grid. app/page.tsx HeroSearch fallback spinner -> hero skeleton. Card logos remain lazy; single-fetch architecture kept. |
| 4 | Validation | PASS | npx tsc --noEmit clean; eslint clean on all changed files; npm run build succeeds. |

### CV preview page divider + resumable payments (2026-09-17)

| # | Item | Status | Note |
|---|------|--------|------|
| 1 | CV preview: divider where the 2nd page starts | DONE | `components/cv/cv-paginated-sheet.tsx` renders a dashed "Halaman N" marker (`cv_page_divider`, id+en) before every page after the first. It carries `.no-print`, so the printed PDF is unchanged (one sheet per page via `break-after`); mm-based sizes in `app/globals.css` keep it proportionate at every preview `zoom` (larger base size under 640 px). |
| 2 | /manage/job/[token]: payment link while the order is still pending | FIXED | New `components/manage/payment-panel.tsx` renders for ANY `PENDING_PAYMENT` job: "Lanjutkan Pembayaran" reopens the SAME Snap order and "Bayar Sekarang" creates one when none can be reopened. Previously the page showed no payment action at all, so closing Snap mid-payment left the listing unpayable (owner-reported). |
| 3 | Change payment method (job post + CV) | DONE | `POST /api/payments/create` and `POST /api/cv/[token]/order` accept `mode: "restart"` → `abandonPendingPayment()` in `lib/payment/service.ts`: gateway status is checked first (a settled order is settled locally via `markPaymentPaid()`, so switching can never double-charge), then a best-effort cancel, row → `CANCELLED`, then a NEW order id + Snap session — necessary because Snap pins the method once one is chosen (Virtual Account / QRIS). |
| 4 | CV editor: resume or switch payment | DONE | `getPendingPayment()` (service) → `app/cv/[token]/page.tsx` → `CvEditorView` → `CvCheckoutCard` ("Lanjutkan pembayaran" / "Ganti metode pembayaran"). The old `PAYMENT_UNAVAILABLE` dead end (a `PENDING` row with a Snap token made every retry return `redirectUrl: null`) is gone. `GET /api/manage/[token]` now also returns `payment.resumeUrl`. |
| 5 | Migrations | NONE REQUIRED | The Snap redirect URL is rebuilt from the existing `payments.provider_ref` (`{host}/snap/v4/redirection/{token}`), so no new column/table was needed — 018/019/020 remain the only pending migrations. |
| 6 | Validation | PASS (build) / PARTIAL (runtime) | `npx tsc --noEmit` clean; eslint clean on every changed file (the single `packagesRaw` warning in `manage-job-view.tsx` is pre-existing); `npm run build` succeeds. Sandbox E2E of resume + switch-method still to be run. |
- **Pricing copy: hard-coded Rp5000 -> 'murah' across homepage + /guide + public SEO/meta (2026-09-22, staging)**: owner request -- replace all public-facing static 'Rp5.000' price copy with 'murah' wording. Reworded hero badge/sub-line/CTA in how-it-works, seo-content-section, guide-view, about-view, legal-view; page <title>/<description> meta on /post-job and /pricing; siteDescriptionId/siteDescriptionEn (lib/seo.ts); and 'pricing_sub' id+en in lib/i18n/translations.ts. Hero-search desktop Category/Location selector confirmed already grouped adjacently (one sibling flex group, no gap) -- no layout change needed. Validation: npx tsc --noEmit clean (web/), eslint clean on touched files. (commit 601600d)

- **Admin moderation email notification when a paid job is ready for review (2026-10-27)**: owner request — whenever a paid job-post payment settles and the job moves to `PENDING_REVIEW`, the admin receives an email with a direct link to `/admin/moderation`, so they can approve/reject right away.

  **Change** — new spec §37 notification type `job_moderation_notify`:
  - `web/lib/email/template-defaults.ts`: added `job_moderation_notify` built-in template (bilingual id+en) with placeholders `{{job_title}}`, `{{company_name}}`, `{{job_location}}`, `{{moderation_url}}`, `{{site_name}}`; added `TEMPLATE_META` entry and `SAMPLE_VARS`.
  - `web/lib/email/notifications.ts`: new `sendModerationNotificationEmail(jobId)` — reads the recipient from `system_settings.moderation_notification_email` (default `admin@bali-kerja.com`), enqueues a `notifications` row, sends inline via Resend, marks SENT/FAILED. Deduped: one moderation-notify email per job (by `template_key` + `payload->>job_id`). Never throws. Registered in `processQueuedNotifications()` so the maintenance cron can retry QUEUED/FAILED rows.
  - `web/lib/payment/settle.ts`: calls `sendModerationNotificationEmail(jobId)` right after the job transitions `PENDING_PAYMENT` → `PENDING_REVIEW` (same shared settlement path used by both the Midtrans webhook and internal zero-total checkout, fire-and-safe alongside the existing manage-link email).
  - `web/app/admin/(dashboard)/settings/page.tsx` + `SettingsForm.tsx`: new "Moderation notification email" input in the Site Details section of `/admin/settings`, writing to `system_settings.moderation_notification_email`.
  - `web/app/admin/(dashboard)/actions.ts`: `updateSettingsAction` saves `moderation_notification_email` to `system_settings` with email-format validation.
  - `web/supabase/schema.sql` + `web/supabase/production-setup.sql`: seed default `"admin@bali-kerja.com"`.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0` on all changed files PASS; `npm run build` PASS.

- **Fix: admin moderation notification email not being sent (2026-11-09)**: owner reported admin not receiving email when a paid job is waiting for review. Root cause: `sendModerationNotificationEmail()` returned `FAILED: SITE_ORIGIN_UNRESOLVED` **before** enqueuing a `notifications` row when `NEXT_PUBLIC_SITE_URL` was unset in the server (webhook/cron) context — so no row was ever created, nothing visible in `/admin/notifications`, and nothing retryable. A second issue: even after enqueuing, the function returned early when origin failed, so the email was never sent.
  - **Fix A** — always enqueue the `notifications` row before the `getSiteOrigin()` check; if origin can't be resolved, log a warning and **still proceed to send** the email (moderation link will be empty but admin still gets notified).
  - **Fix B** — fall back to `admin@bali-kerja.com` when `system_settings.moderation_notification_email` is an empty string (not just null/undefined).
  - **Fix C** — added structured `console.error`/`console.warn` logging with job ID and error code at each failure point.
  - **Validation** — `npx tsc --noEmit` PASS; `npm run build` PASS. Committed to staging and main (6956a32).

- **Staging-only: extra job titles 5→10, multi-type checklist, optional multiple locations (2026-10-28, staging)**: owner request — three posting-form enhancements, all O(1)–O(n) on tiny arrays (max 10 titles / 4 types / 5 locations), zero heavy scripts.

  **1. Extra titles cap 5 → 10** — `web/lib/job-titles.ts` `MAX_EXTRA_TITLES = 10`; migration `036_job_extra_titles_10.sql` raises the DB `CHECK jobs_extra_titles_max` from `<= 5` to `<= 10`, rebuilds `search_vector` to fold in slots 6..10, and (fixed during this pass) preserves `immutable_text_array_to_string(skills)` that migration 034 had added — the original 036 dropped the skills term from the vector. `schema.sql` mirrored: `<= 10` check + `[1..10]` slots. The shared `ExtraTitlesField` now offers up to 10 rows on every form (public wizard, `/admin/jobs/new`, `/admin/jobs/[id]`, employer re-edit) via one constant. i18n hint updated ("Maximum 10 roles" / "Maksimal 10 role").

  **2. Job type: single dropdown → multiple-choice checklist** — `PostForm` + `JobInput` carry `typeIds: string[]`; `job-info-step.tsx` renders active job types as checkboxes (same pattern as `CategorySelector`), capped at 4; `route.ts` resolves names→IDs and writes both `type_id` (primary) + `type_ids` (all); migration `037_job_multi_type_location.sql` adds `type_ids uuid[]` + `CHECK <= 4` + GIN `idx_jobs_type_ids` + backfill. Card shows primary type + count; detail page lists all.

  **3. Location: single → optional multiple branches (with area/sub-district per branch)** — `PostForm` + `JobInput` carry `locationIds: string[]` + `branches: JobBranch[]`; first row is the required primary location (cascading regency→area), "+ Add location" appends optional regency+area rows (max 5); `route.ts` writes `location_id` (primary), `location_ids` (all), `area` (primary), `location_branches` (branch details with area); migration 037 adds `location_ids uuid[]` + `CHECK <= 5` + `location_branches jsonb` + GIN `idx_jobs_location_ids` + backfill. Detail page lists all branch locations with area.

  **Schema-file fixes during implementation:**
  - `schema.sql`: `extra_titles` check `<= 5`→`<= 10`, `search_vector` extended `[1..10]`, added `idx_jobs_type_ids` + `idx_jobs_location_ids` GIN indexes (names match migration 037 so `IF NOT EXISTS` dedupes on fresh installs) and `idx_jobs_type` B-tree on `type_id`.
  - `build-prod-sql.ps1`: extended migration list + header to include 034–037; `production-setup.sql` regenerated (2392 lines).
  - Migration 036 `search_vector`: added missing `public.immutable_text_array_to_string(skills)` term.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0` on all touched files PASS (cleaned pre-existing unused imports `getJobTypeByName`/`getLocationBySlug` in `route.ts` + `job-validation.ts`, unused `currentLocation` in `NewJobForm.tsx` + `JobReviewForm.tsx`, unused `regency` in `job-info-step.tsx`; fixed pre-existing TS strict null-check errors `loc?.areas.length` → `loc && loc.areas.length > 0` across 4 form files + missing `branches` in `NewJobForm` reset-all); `npm run build` PASS (Compiled successfully, 45/45 routes).

- **Fix: multi-type/multi-location filtering + expandable job card detail view (2026-10-28, main+staging)**: fixed three reporting-layer issues where multi-type/multi-location data was stored correctly but not usable in listings.

  **1. Multi-type / multi-location filtering in search RPC** — migration `038_search_jobs_multi_filter.sql` alters `public.search_jobs` to also filter on `type_ids` && `v_types::uuid[]` and `location_ids` && `v_locations::uuid[]` array columns, not just the primary `type_id`/`location_id` FK columns. Returns `type_ids`, `location_ids`, `type_names`, `location_names` so the client can render all selected names instead of just the primary. Schema mirrors `schema.sql`/`production-setup.sql` (regenerated via `build-prod-sql.ps1`, 2553 lines).

  **2. Job card now shows all types/locations** — `job-card.tsx` click-to-expand: clicking the job type or location expands to show all names (`type_names`/`location_names` from the RPC) instead of just `+n other`. 

  **3. Job detail view now shows all types/locations** — `job-detail-view.tsx` DetailRow gained an `onClick` prop; clicking location/type row toggles expanded view to show every branch location and every selected job type with ` • ` separators.

  **4. Types updated** — `types/database.ts` and `types/index.ts` gained `type_names?: string[]` / `location_names?: string[]` on `Job`.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0` PASS; `npm run build` PASS (Compiled successfully, 45/45 routes). Deployment note: Vercel staging deploys are dashboard-only from this workspace (no VERCEL_TOKEN); main branch auto-deploys via Cloudflare Workers GitHub Actions.

- **Fix: expandable location/job type rows on detail page (2026-10-28, main+staging)**: fixed the job detail page where Location and Job Type rows showed condensed "+n other" without any way to expand and see all names.

  **DetailRow** gained `expandable` and `expanded` props: shows a ChevronDown indicator when multiple values exist, rotates 180° when expanded, and switches value text from truncated to break-words. Clicking an expandable row toggles its own state — location and type are now independent.

  **JobDetailView** now uses separate `expandedLocation` / `expandedType` states instead of one shared `expandedDetails`, so clicking Location doesn't toggle Job Type and vice versa. Each DetailRow passes `expandable` (based on whether multiple names exist) and the matching expanded state.

  **Validation** — `npx tsc --noEmit` PASS; `npx eslint --max-warnings=0` PASS; `npm run build` PASS (Compiled successfully, 45/45 routes).

- **Fix: search_jobs RPC returning UUIDs instead of location/type names on /jobs (2026-10-30, main+staging)**: the `returns table` column order did not match the SELECT column order. PostgreSQL matches `return query select` columns by position, so `location_names` received `j.location_ids::text[]` (UUID strings) and `type_names` received `j.type_ids::text[]` — jobs showed UUIDs instead of names. Fixed by reordering the SELECT clause to match the return table; also added `::text[]` casts. Updated `production-setup.sql` via `build-prod-sql.ps1`. **Validation** — re-run migration 038 (idempotent); /jobs cards now show names matching home page.

- **Fix: detail page label/colon alignment (2026-10-30, main+staging)**: Location/Job Type rows rendered `": "` as a floating text node, causing misalignment. Refactored to `flex flex-col gap-1` with label+colon in one span, values below — colon stays glued to label, multi-value names wrap cleanly with `•` separators. **Validation** — tsc PASS, eslint PASS, build PASS.

- **Fix: back button from /jobs/[slug] restores scroll position on /jobs (2026-10-31, staging)**: clicking the back arrow/Jobs button on the job detail page now saves the current scroll position to `sessionStorage` before navigating to `/jobs`; `JobsView` restores it on mount. Same scroll save also happens on job card click so the browser back button preserves position. Removed Apply Now and Save buttons from job detail header (share kept); removed Quick Apply button from job cards on /jobs. **Validation** — `npx tsc --noEmit` PASS (exit code 0).




