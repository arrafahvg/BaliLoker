# Bali Public Job Portal
## Full Product Specification & Build Prompt

Build a production-ready, modern, mobile-first public job marketplace focused specifically on job vacancies in Bali, Indonesia.

Working project name: **BaliKerja**

The final brand/domain can be configured later.

The website must be:

- Extremely fast
- Mobile-first
- SEO optimized
- Bilingual: Bahasa Indonesia and English
- Free for job seekers
- No login required for job seekers
- No login required for employers/job posters
- Paid job posting for employers
- Admin moderation before publication
- Automatic payment/refund workflow
- Secure admin dashboard
- Full CMS
- Configurable pricing
- Configurable promotional banners
- Scalable
- Production-ready

Do not build only a landing page or static mockup.

Build the actual application architecture with database, authentication, payment workflow, backend logic, admin system and CMS.

---

# 1. PRODUCT CONCEPT

The platform is a public Bali job marketplace.

### Job Seekers

- Browse jobs for free.
- No registration.
- No login.
- No account.
- Search jobs.
- Filter jobs.
- View job details.
- Apply directly to employers.
- Apply through WhatsApp, email or external application URL.
- Report suspicious or expired jobs.

### Job Posters

- No registration.
- No login.
- Submit a job vacancy.
- Select a paid package.
- Pay online.
- Wait for admin moderation.
- If approved, job is published.
- If rejected, payment is automatically refunded where supported by the selected payment method.
- Receive a secure private management link to check submission status.

### Admin

- Secure login required.
- Review all submissions.
- Approve/reject/request changes.
- Manage jobs.
- Manage payments.
- Manage refunds.
- Manage pricing.
- Manage categories.
- Manage locations.
- Manage banners.
- Manage website content.
- Manage translations.
- View analytics.
- View revenue.
- View reports.
- Manage admins.
- View audit logs.

---

# 2. CORE BUSINESS MODEL

The main proposition should be extremely simple.

For job seekers:

> Gratis untuk pencari kerja.

For employers:

> Pasang lowongan mulai Rp5.000.

Do not introduce unnecessary complexity to the public user journey.

### Job Seeker Flow

Visit → Search → Open job → Apply

### Job Poster Flow

Post Job → Fill Form → Select Package → Pay → Admin Review → Approved → Published

or

Post Job → Pay → Admin Rejects → Refund

---

# 3. PRICING SYSTEM

Create a fully configurable pricing system through CMS.

Initial packages:

## BASIC

**Price:** Rp5,000  
**Duration:** 30 days

Features:

- Standard listing
- Standard job card
- Search visibility
- Job detail page

## FEATURED

**Price:** Rp15,000  
**Duration:** 30 days  
**Featured placement:** 7 days

Features:

- Featured badge
- Priority placement
- Appears above Basic jobs
- Highlighted card
- Homepage featured section
- 7 days of featured placement
- After featured period ends, job remains active as a normal listing until its posting duration expires

## PREMIUM

**Price:** Rp35,000  
**Duration:** 30 days  
**Premium placement:** 30 days

Features:

- Premium badge
- Highest listing priority
- Highlighted card
- Homepage priority placement
- Priority search placement
- Premium visual treatment

### CMS Configuration

The administrator must be able to change:

- Package name
- Price
- Currency
- Duration
- Featured duration
- Description
- Features
- Badge
- Display order
- Active/inactive
- Visibility

without changing code.

The system must also allow the admin to create additional packages.

---

# 4. PAYMENT ECONOMICS

Because the Basic package costs only Rp5,000, payment gateway economics are important.

The system must store:

- Gross amount
- Gateway fee
- Payment method fee
- Tax/PPN where applicable
- Refund amount
- Refund fee where applicable
- Net revenue

Admin dashboard must show:

**Gross Revenue - Payment Fees - Refunds = Net Revenue**

Do not hard-code payment fees.

Create configurable payment fee rules so the admin can enter or update gateway fee assumptions.

---

# 5. PAYMENT GATEWAY

Build the payment system using a provider abstraction.

Preferred initial provider:

**Midtrans**

But architect the code so Xendit can be added later.

Create an abstraction such as:

`PaymentProvider`

with:

- `createPayment()`
- `getPaymentStatus()`
- `refundPayment()`
- `cancelPayment()`
- `verifyWebhook()`
- `getRefundStatus()`

Possible implementations:

- `MidtransProvider`
- `XenditProvider`

Do not tightly couple the entire application to one provider.

---

# 6. PAYMENT FLOW

Correct flow:

1. Employer fills job form.
2. Server validates all data.
3. Employer selects package.
4. Server creates a unique internal order ID.
5. Server creates payment transaction.
6. Employer completes payment.
7. Payment provider sends webhook.
8. Server verifies webhook.
9. Payment is recorded.
10. Job status becomes `PAID_PENDING_REVIEW`.
11. Admin sees the job in moderation queue.
12. Admin reviews the job.

### If Approved

- Job status = `APPROVED`
- Job status becomes `PUBLISHED`
- `publication_start` = approval timestamp
- `publication_end` = approval timestamp + package duration
- `featured_start` = approval timestamp
- `featured_end` = approval timestamp + featured duration
- Job becomes publicly visible.
- Employer receives notification.

### If Rejected

- Job status = `REJECTED`
- Refund request is created.
- Server requests refund through payment provider.
- Refund status = `REFUND_PENDING`.
- When provider confirms refund:
  - Refund status = `REFUNDED`.
- Employer receives rejection/refund notification.

**IMPORTANT:**

Never trust payment status supplied by the browser.

Always verify payment through the payment provider's server-side webhook/API.

Implement webhook idempotency.

The same webhook must never create duplicate payments, refunds or publications.

---

# 7. PAYMENT STATES

Use explicit payment states:

- `PAYMENT_CREATED`
- `PAYMENT_PENDING`
- `PAYMENT_SETTLED`
- `PAYMENT_FAILED`
- `PAYMENT_EXPIRED`
- `REFUND_PENDING`
- `REFUNDED`
- `REFUND_FAILED`
- `REFUND_MANUAL_REQUIRED`
- `CANCELLED`

---

# 8. JOB STATES

Use explicit job states:

- `DRAFT`
- `PAYMENT_PENDING`
- `PAYMENT_PAID`
- `PAID_PENDING_REVIEW`
- `CHANGES_REQUESTED`
- `APPROVED`
- `PUBLISHED`
- `REJECTED`
- `REFUND_PENDING`
- `REFUNDED`
- `EXPIRED`
- `CANCELLED`

Do not use a simple boolean such as `approved = true`.

---

# 9. REFUND RULES

When an admin rejects a paid job:

1. Record rejection reason.
2. Change job status to `REJECTED`.
3. Create refund record.
4. Attempt refund through gateway.
5. Store provider refund ID.
6. Store refund amount.
7. Store refund status.
8. Track webhook/status updates.
9. Notify employer.

If the selected payment method does not support automatic refund through the gateway:

- Do not pretend that the refund succeeded.
- Set refund status = `REFUND_MANUAL_REQUIRED`.
- Show the case prominently in Admin → Refunds.
- Allow admin to manually resolve the refund.
- Record manual refund reference.
- Record refund completion timestamp.

Admin dashboard must therefore have:

- Automatic Refund
- Manual Refund Required
- Refund Pending
- Refunded
- Refund Failed

---

# 10. JOB POSTING FORM

Create a multi-step mobile-friendly posting flow.

## Step 1: Job Information

To keep the posting flow fast (target: 3-5 minutes, per section 84), split fields into a short required set and a clearly optional set. Do not present all fields as equally mandatory-looking.

Required fields (minimum needed to publish a usable listing):

- Job Title *
- Company Name *
- Job Category *
- Job Type *
- Location * (regency)
- Job Description *

Location / Regency behavior:

- Location is a single cascading select: choose Regency first (e.g. Badung), then optionally narrow to a specific Area within it (e.g. Canggu). This is one field group, not two separate free-text inputs, so the data stays consistent with the location filter/taxonomy used on the seeker side (section 19).
- If the employer skips the Area step, the job is simply tagged at the regency level.

Optional fields (collapsed under an "Add more details" expandable section, off by default):

- Company Logo
- Salary Minimum / Maximum
- Salary visibility
- Experience Level
- Education Level
- Number of Positions
- Application Deadline
- Expected Start Date
- Responsibilities
- Requirements
- Benefits
- Skills
- Languages Required
- Remote / On-site / Hybrid
- Gender requirement (where legally appropriate)
- Age requirement (where legally appropriate)

Show a short inline note near the optional section, e.g. "Menambahkan detail seperti gaji dan pengalaman membantu lowongan Anda mendapat lebih banyak pelamar yang relevan" ("Adding details like salary and experience helps your listing attract more relevant applicants"), to encourage completion without forcing it.

Do not force unnecessary fields.

---

# 11. APPLICATION METHODS

Employer chooses one or more:

- WhatsApp
- Email
- External Application URL
- Company Website
- Custom Instructions

For WhatsApp, create a prefilled application message.

Example:

> Halo, saya tertarik dengan lowongan [JOB TITLE] di [COMPANY]. Saya ingin melamar posisi tersebut.

For email:

Use `mailto`.

For external URL:

Open the application URL.

Validate URLs server-side.

Prevent dangerous URL schemes such as `javascript:`.

---

# 12. COMPANY INFORMATION

Fields:

- Company Name *
- Logo
- Company Description
- Website
- Instagram
- WhatsApp
- Email

Do not require employer accounts.

**Logo fallback:** When a company does not upload a logo, the system shows an
automatically generated category icon based on the job's category (see §22/§23) —
never a blank/broken image or a broken URL. A letter monogram (company initials)
may be used as an additional fallback if no category icon applies.

---

# 13. PREVIEW

Before payment, display exactly how the public job listing will look.

Employer must confirm:

> I confirm that the information provided is accurate and that this vacancy is legitimate.

Require acceptance of:

- Terms & Conditions
- Posting Guidelines
- Refund Policy

---

# 14. PRIVATE JOB MANAGEMENT

Because employers do not have accounts, create a secure private management URL.

Example:

`/manage/job/[secure-token]`

The token must be:

- Cryptographically random
- Long
- Non-sequential
- Impossible to guess
- Stored securely
- Revocable

The management page should show:

- Submission ID
- Job title
- Company
- Package
- Payment amount
- Payment status
- Review status
- Publication status
- Publication date
- Expiration date
- Featured expiration
- Refund status
- Rejection reason if applicable

Do not expose internal admin information.

---

# 15. HOMEPAGE

Create a modern, premium, minimalist homepage.

Primary hero:

> Temukan Kerja di Bali

English:

> Find Your Next Job in Bali

Supporting text:

> Lowongan kerja terbaru dari berbagai perusahaan di seluruh Bali.

Search:

`[ Posisi, perusahaan, atau skill ] [ Lokasi ] [ Cari ]`

Primary employer CTA:

> Pasang Lowongan

Supporting CTA text:

> Mulai dari Rp5.000

---

# 16. HOMEPAGE SECTIONS

Order:

1. Hero search
2. Featured jobs
3. Latest jobs
4. Browse by location
5. Browse by category
6. Employer CTA
7. Trust section
8. Promotional banner
9. Footer

---

# 17. FEATURED JOBS

Featured and Premium jobs should have priority.

Use visual distinction but do not make the UI noisy.

Possible badges:

- FEATURED
- PREMIUM

Premium should have higher priority than Featured.

Featured/Premium ordering must be configurable.

---

# 18. LATEST JOBS

Normal jobs should be sorted by:

**Newest approved/published date**

not submission date.

This prevents an old job that was stuck in moderation from appearing as "new".

---

# 19. LOCATIONS

Initial locations:

- Badung
- Denpasar
- Gianyar
- Tabanan
- Buleleng
- Bangli
- Jembrana
- Karangasem
- Klungkung

Also support more specific areas such as:

- Canggu
- Seminyak
- Kuta
- Legian
- Jimbaran
- Nusa Dua
- Uluwatu
- Sanur
- Ubud
- Kerobokan
- Berawa
- Pecatu
- etc.

These should be manageable through CMS.

---

# 20. JOB CATEGORIES

Initial categories:

- Hospitality & Tourism
- Hotel & Villa
- Restaurant & F&B
- Retail
- Sales
- Marketing
- Administration
- Finance & Accounting
- Human Resources
- IT & Technology
- Design & Creative
- Education
- Healthcare
- Engineering
- Construction
- Logistics
- Customer Service
- Security
- Driver
- Internship
- Freelance
- Remote

Admin can manage categories.

---

# 21. JOB LISTING PAGE

URL:

`/jobs`

Features:

- Search
- Filters
- Sorting
- Pagination
- Mobile filter drawer

Filters:

Primary filters (always visible, including on mobile before opening the filter drawer):

- Keyword
- Location
- Category
- Job type

Secondary filters (tucked under an expandable "More filters" section on desktop, and inside the mobile filter drawer below the primary filters):

- Salary
- Experience
- Education
- Posted date
- Work arrangement
- Featured

This progressive disclosure keeps the default filter surface simple (in line with the "understand the site in ~3 seconds" principle in section 84) while still supporting power users who want to narrow further.

Location filter behavior:

- Location values include both regency-level entries (Badung, Denpasar, etc.) and area-level entries (Canggu, Seminyak, Uluwatu, etc.), and these commonly overlap geographically.
- Support multi-select on the location filter so a seeker can select several nearby areas at once (e.g. Canggu + Berawa + Kerobokan) instead of only exact single-area matching.
- Consider an optional "Show nearby areas" toggle that expands results to areas within the same regency when a specific area returns few results, so seekers aren't stuck with an empty result set from an overly narrow area pick.

Sorting:

- Recommended
- Newest
- Salary highest
- Salary lowest

Priority:

1. Premium
2. Featured
3. Normal

Within each priority:

Newest approved jobs first.

---

# 22. JOB CARD

Display:

- Company logo *(if none uploaded, show an auto-generated category icon from the job's category — never an empty/broken box)*
- Job title
- Company
- Location
- Job type
- Salary
- Experience
- Posted time
- Badge

Keep cards lightweight.

Do not load large company images unnecessarily.

### Quick Apply

If WhatsApp is one of the employer's selected application methods, show a small WhatsApp quick-apply icon/button directly on the job card (not only on the detail page).

Tapping it opens the prefilled WhatsApp message (see section 11) without requiring the seeker to open the job detail page first.

This shortens the seeker journey for the common case and supports the "apply in under 2 minutes" target in section 84.

Other application methods (email, external URL) remain accessible from the job detail page as normal.

---

# 23. JOB DETAIL

URL:

`/jobs/[slug]`

Include:

- Job title
- Company
- Logo *(same category-icon fallback as §22 when no logo is uploaded)*
- Location
- Salary
- Job type
- Experience
- Education
- Posted date
- Deadline
- Description
- Responsibilities
- Requirements
- Benefits
- Skills
- Company information
- Application buttons

Primary CTA:

> Lamar Sekarang

English:

> Apply Now

Also:

> Laporkan Lowongan

---

# 24. JOB REPORTING

Visitors can report jobs.

Reasons:

- Scam
- Fake vacancy
- Incorrect information
- Expired vacancy
- Misleading salary
- Prohibited content
- Discrimination
- Other

Reports go into admin moderation.

Admin can:

- Review
- Dismiss
- Hide job
- Reject job
- Contact poster
- Mark resolved

---

# 25. ANTI-SPAM

Because job posting is public and has no account requirement, anti-spam is essential.

Use:

**Cloudflare Turnstile**

Also implement:

- Rate limiting
- IP throttling
- Duplicate detection
- Submission frequency limits
- Suspicious URL detection
- Content validation
- Server-side validation

Do not rely only on CAPTCHA.

---

# 26. ANTI-SCAM FLAGS

Automatically flag suspicious submissions.

Potential signals:

- Very high salary
- Applicant payment requirements
- Requests for deposits
- Crypto payment requests
- Suspicious URLs
- Repeated duplicate jobs
- Excessive capitalization
- Suspicious contact information
- Repeated submissions from same IP/device
- Company name mismatch
- Suspicious email domain

These should create ADMIN WARNINGS.

Do not automatically reject solely based on these signals unless the admin configures such rules.

---

# 27. ADMIN DASHBOARD

Create:

`/admin`

Require secure admin authentication.

Dashboard should answer:

> "What needs my attention?"

Top cards:

- Pending Review
- Refunds Pending
- Reports
- Active Jobs
- Featured Jobs
- Expiring Soon
- Revenue This Month
- Net Revenue This Month

---

# 28. ADMIN NAVIGATION

Sidebar:

- Dashboard
- Jobs
- Moderation
- Companies
- Payments
- Refunds
- Reports
- Analytics
- Packages
- Categories
- Locations
- Banners
- CMS
- Notifications
- Admin Users
- Settings
- Audit Logs

---

# 29. MODERATION QUEUE

Display:

- Job title
- Company
- Category
- Location
- Package
- Payment status
- Amount
- Submission date
- Contact details
- Risk flags

Actions:

- APPROVE
- REJECT
- REQUEST CHANGES
- FLAG

Reject requires reason.

Suggested reasons:

- Incomplete information
- Suspicious vacancy
- Duplicate
- Misleading information
- Prohibited content
- Invalid company information
- Incorrect location
- Other

Allow custom reason.

---

# 30. ADMIN JOB MANAGEMENT

Admin can:

- Search jobs
- Filter jobs
- Edit
- Approve
- Reject
- Hide
- Extend
- Expire
- Delete
- Change package
- View payment
- View reports

Every admin change must be logged.

---

# 31. COMPANY MANAGEMENT

Admin can view:

- Company
- Number of jobs
- Active jobs
- Previous submissions
- Rejected submissions
- Reports
- Revenue generated

Use this information to identify repeat suspicious posters.

Do not publicly expose internal risk scores.

---

# 32. CMS

Create a complete CMS.

Admin can manage:

- Homepage
- Pricing
- Categories
- Locations
- Banners
- Static pages
- Footer
- Navigation
- FAQ
- Posting guidelines
- Terms
- Privacy
- Refund policy
- Contact information
- SEO metadata
- Translations

No code changes should be required for normal content changes.

---

# 33. BANNER SYSTEM

Admin can create promotional banners.

Fields:

- Title
- Subtitle
- Image
- CTA text
- CTA URL
- Start date
- End date
- Active/inactive
- Placement
- Priority

Placements:

- Homepage hero
- Homepage between sections
- Job listing
- Job detail
- Homepage footer

Allow multiple banners.

Support scheduled banners.

---

# 34. PROMOTIONAL PRODUCTS

Architect CMS so future products can be created:

- Homepage Banner
- Sponsored Job
- Sponsored Company
- Category Sponsorship
- Employer Spotlight

Do not build these as hard-coded special cases.

They should eventually be configurable advertising products.

---

# 35. ANALYTICS

Track:

- Job views
- Apply clicks
- WhatsApp clicks
- Email clicks
- External application clicks
- Searches
- Popular keywords
- Popular categories
- Popular locations
- Featured impressions
- Banner impressions
- Banner clicks

Admin dashboard:

- Top jobs
- Top companies
- Top categories
- Top locations
- Top searches

---

# 36. REVENUE DASHBOARD

Track:

- Gross revenue
- Payment fees
- Refunds
- Net revenue

Time ranges:

- Today
- Yesterday
- This week
- This month
- Last month
- This year
- Custom

Charts:

- Revenue by day
- Revenue by month
- Revenue by package
- Jobs sold by package
- Refund rate
- Payment methods
- Average order value

Example:

```text
Basic:
124 × Rp5,000

Featured:
87 × Rp15,000

Premium:
12 × Rp35,000

Gross Revenue

Payment Fees

Refunds

Net Revenue
```

---

# 37. EMAIL

Use Resend or equivalent transactional email provider.

Initial notification types:

### Employer

- Payment created
- Payment successful
- Job submitted
- Job approved
- Job rejected
- Refund initiated
- Refund completed
- Job expiring soon
- Job expired
- Management link (the private `/manage/job/<token>` URL is the employer's only credential for editing/monitoring the job — it must also be emailed so it is not lost when the browser closes)

### Admin

- New paid job
- New report
- Refund failed
- Suspicious submission

Create editable email templates through CMS.

---

# 38. BILINGUAL SYSTEM

Languages:

- Indonesian
- English

Default:

**Indonesian**

Automatically detect browser/system language.

If:

`id-ID` / `id`

use Indonesian.

If:

`en-US` / `en-GB` / `en`

use English.

For all other languages:

use Indonesian.

Provide visible switcher:

`ID | EN`

Remember manually selected language with cookie/local preference.

Do not machine-translate user-generated job descriptions automatically.

System UI translations must be editable.

---

# 39. SEO URL STRUCTURE

Indonesian:

```text
/
/jobs
/jobs/[slug]
/post-job
/categories/[slug]
/locations/[slug]
```

English:

```text
/en
/en/jobs
/en/jobs/[slug]
/en/post-job
/en/categories/[slug]
/en/locations/[slug]
```

Use canonical and hreflang metadata correctly.

Avoid duplicate SEO content.

---

# 40. JOB SEO

Every published job must generate:

- Unique title
- Meta description
- Canonical URL
- Open Graph
- Social preview
- Breadcrumb schema
- JobPosting JSON-LD

Use JobPosting structured data only for valid active vacancies.

Expired jobs must not remain in the active JobPosting sitemap.

---

# 41. SITEMAP

Generate dynamic XML sitemap.

Include:

- Homepage
- Categories
- Locations
- Active jobs
- CMS pages

Exclude:

- Drafts
- Pending jobs
- Rejected jobs
- Expired jobs
- Admin
- Private employer management pages

---

# 42. PERFORMANCE

Performance is a primary product requirement.

Target:

**Lighthouse Mobile Performance: 90+**

Prioritize:

- Server rendering
- Static generation where appropriate
- Server Components
- Minimal client JavaScript
- Image optimization
- AVIF/WebP
- Lazy loading
- CDN
- Browser caching
- Database indexes
- Efficient queries
- Pagination
- Avoid N+1 queries
- Avoid unnecessary client state
- Avoid heavy animation libraries

The homepage should feel instant on a normal Indonesian mobile connection.

Do not download the entire job database to the browser.

---

# 43. CACHING

Public job data can be cached.

Use:

- Next.js caching
- CDN caching
- Cloudflare where appropriate

Do not cache:

- Admin pages
- Payment pages
- Private management URLs
- Sensitive data

When a job is approved/rejected/expired, invalidate relevant caches.

---

# 44. SECURITY

Implement:

- Secure admin authentication
- Role-based authorization
- Password hashing
- Secure sessions
- CSRF protection
- XSS protection
- SQL injection prevention
- Input sanitization
- Server-side validation
- Rate limiting
- Webhook signature verification
- Webhook idempotency
- Secure private management tokens
- Login throttling
- Audit logs
- Security headers

Never expose:

- Payment secrets
- Supabase service role key
- Admin credentials
- Database credentials
- Private management tokens
- Internal moderation data

Use environment variables for all secrets.

---

# 45. ADMIN AUTHENTICATION

Only admins can log in.

Use Supabase Auth or equivalent secure authentication.

Admin roles:

- `SUPER_ADMIN`
- `ADMIN`
- `MODERATOR`
- `FINANCE`

Permissions:

### SUPER_ADMIN
Everything.

### ADMIN
Jobs, CMS, analytics, settings except critical security settings.

### MODERATOR
Moderation and reports.

### FINANCE
Payments and refunds.

Do not rely only on frontend route hiding.

Enforce authorization server-side.

---

# 46. AUDIT LOG

Log:

- Login
- Logout
- Approve
- Reject
- Request changes
- Edit job
- Delete job
- Hide job
- Refund
- Manual refund
- Change pricing
- Change settings
- Change CMS
- Create admin
- Remove admin

Store:

- Admin ID
- Action
- Entity
- Entity ID
- Timestamp
- Previous value where appropriate
- New value where appropriate
- IP where appropriate

---

# 47. DATABASE

Use PostgreSQL through Supabase.

Suggested tables:

```text
admins
admin_roles
admin_sessions
companies
jobs
job_categories
job_locations
job_types
job_packages
job_submissions
payments
refunds
payment_webhooks
job_reports
job_views
job_applications
banners
banner_impressions
cms_pages
cms_settings
translations
notifications
email_templates
audit_logs
system_settings
```

Use foreign keys.

Use indexes for:

- Job status
- Publication date
- Expiration date
- Category
- Location
- Package
- Company
- Slug
- Payment status

Use full-text/search indexes where appropriate.

---

# 48. JOB EXPIRATION

When a job is approved:

`publication_start = approval timestamp`

`publication_end = publication_start + package duration`

`featured_start = publication_start`

`featured_end = featured_start + featured duration`

When `publication_end` is reached:

job becomes `EXPIRED`.

Expired jobs:

- disappear from active listings
- disappear from search
- disappear from sitemap
- can remain accessible via direct URL
- show "Lowongan ini telah berakhir"
- show related active jobs

Do not delete expired jobs immediately because historical analytics and accounting records must remain.

---

# 49. CRON / AUTOMATION

Create scheduled jobs for:

- Expiring jobs
- Expiring featured placements
- Expired jobs
- Reminder emails
- Refund status reconciliation
- Payment reconciliation
- Analytics aggregation

Use Vercel Cron or Supabase scheduled functions where appropriate.

Do not rely only on the visitor opening the website to trigger expiration.

---

# 50. TECH STACK

Use:

### Frontend

- Next.js with App Router
- TypeScript

### Styling

- Tailwind CSS

### UI

- shadcn/ui
- Radix primitives where needed

### Icons

- Lucide

### Database

- Supabase PostgreSQL

### Authentication

- Supabase Auth

### Storage

- Supabase Storage

### Hosting

- Vercel initially

### DNS/CDN/security

- Cloudflare

### Bot protection

- Cloudflare Turnstile

### Payment

- Midtrans initially

### Payment architecture

Provider abstraction allowing Xendit later.

### Email

Resend

### Charts

Recharts

### Analytics

Privacy-conscious analytics and optional Google Analytics.

### Source control

GitHub

---

# 51. COST REQUIREMENT

The architecture should use free tiers wherever practical.

Initial infrastructure target:

| Service | Initial Cost |
|---|---:|
| Domain | Paid |
| Hosting | Free tier initially |
| Database | Supabase Free initially |
| Storage | Supabase Free initially |
| Email | Resend Free initially |
| Bot protection | Cloudflare Turnstile Free |
| CDN/DNS | Cloudflare Free |
| Source control | GitHub Free |
| Payment | No monthly infrastructure requirement, but transaction fees apply |

IMPORTANT:

Do not assume free tiers are guaranteed for a commercial production business indefinitely.

The application must be designed so services can be upgraded individually later.

---

# 52. VERCEL CONSIDERATION

The application should be deployable to Vercel.

However, structure the project so it can also be deployed elsewhere if required.

Do not create unnecessary Vercel-specific dependencies.

Keep:

- Database
- Authentication
- Storage
- Payments
- Email

provider-independent where practical.

---

# 53. IMAGE / FILE STORAGE

Company logos and banners should be stored in Supabase Storage.

Requirements:

- Validate file type
- Validate MIME type
- Validate file size
- Resize images
- Generate optimized versions
- Prevent executable uploads
- Use public bucket only where appropriate

Recommended:

Logo maximum:
1-2 MB

Banner maximum:
3-5 MB

Do not serve original huge images unnecessarily.

---

# 54. ADMIN CMS SETTINGS

Configurable:

- Website name
- Logo
- Favicon
- Contact email
- WhatsApp
- Social links
- Default language
- Currency
- Job duration
- Package prices
- Package features
- Categories
- Locations
- Job types
- Banners
- SEO metadata
- Analytics IDs
- Payment settings
- Email templates
- Refund rules
- Moderation rules
- Posting limits
- Maintenance mode

---

# 55. POSTING LIMITS

Because there is no employer login, implement anti-abuse controls.

Configurable:

- Maximum submissions per IP per day
- Maximum failed payment attempts
- Maximum jobs per company per day
- Maximum pending jobs per company
- Maximum logo size
- Maximum description length

Use IP as only one signal.

Do not permanently ban solely based on IP because mobile networks can share IP addresses.

---

# 56. COMPANY DUPLICATE DETECTION

When submitting a job, detect possible duplicate company/job.

Compare:

- Company name
- Website
- Email
- WhatsApp
- Job title
- Similar description

Flag suspicious duplicates for admin.

Do not automatically reject unless configured.

---

# 57. PUBLIC COMPANY PAGES

Prepare architecture for future company pages.

Possible future URL:

`/companies/[slug]`

If implemented in V1:

Show:

- Company logo
- Company name
- Description
- Website
- Social links
- Active vacancies

---

# 58. MOBILE UX

Mobile is the primary experience.

Bottom navigation:

- Home
- Jobs
- Categories
- Post Job

The Post Job button should be visually prominent.

Job detail:

Sticky bottom Apply button.

Search:

Large touch-friendly search field.

Filters:

Mobile drawer.

Admin:

Responsive but optimized for desktop.

---

# 59. DESIGN DIRECTION

The design should feel:

- Modern
- Premium
- Minimal
- Fast
- Friendly
- Trustworthy
- Bali-specific
- Startup-quality

Do not create a generic corporate HR portal.

Do not make it look like an old classifieds website.

Do not overuse gradients.

Do not use excessive animation.

Use:

- Generous whitespace
- Strong typography
- Rounded cards
- Subtle borders
- Subtle shadows
- Clear hierarchy
- Tasteful Bali visual references

The Bali identity should be subtle and modern rather than touristy.

Avoid turning the website into a travel website.

---

# 60. ACCESSIBILITY

Implement:

- Semantic HTML
- Keyboard navigation
- Focus states
- Accessible forms
- Labels
- Error messages
- Screen reader support
- Proper contrast
- Accessible dialogs
- Accessible buttons

---

# 61. LEGAL PAGES

Create:

- About
- Contact
- Terms & Conditions
- Privacy Policy
- Refund Policy
- Posting Guidelines
- Disclaimer
- Employer Guide
- Job Seeker Guide
- FAQ

Content must be editable through CMS.

The disclaimer should clearly explain that the platform is a job advertising marketplace and does not guarantee employment or independently guarantee every employer beyond the actual moderation process performed.

Do not claim "verified employer" unless a real verification process exists.

---

# 62. TRUST MESSAGING

Use accurate messaging such as:

> Setiap lowongan diperiksa sebelum ditayangkan.

English:

> Every vacancy is reviewed before publication.

Other trust points:

> Gratis untuk pencari kerja.

> Job seekers use the platform for free.

> Tanpa registrasi.

> No registration required.

> Pasang lowongan mulai Rp5.000.

> Post a vacancy from Rp5,000.

Do not make exaggerated claims.

---

# 63. FUTURE WHATSAPP INTEGRATION

Architect the notification layer so WhatsApp can be added later.

Potential future notifications:

- Job approved
- Job rejected
- Refund completed
- Job expiring
- Payment completed

Do not make WhatsApp Business API mandatory for V1.

---

# 64. FUTURE FEATURES

Keep architecture extensible for:

- Employer accounts
- Candidate accounts
- Saved jobs
- Job alerts
- CV database
- Candidate profiles
- Recruitment services
- AI job matching
- Employer subscriptions
- Sponsored companies
- Sponsored categories
- Recruitment agency accounts
- Bulk job posting
- Employer verification
- WhatsApp notifications

Do not implement these unless explicitly requested.

---

# 65. V1 SCOPE

V1 must contain:

### Public

- Homepage
- Job search
- Job listing
- Filters
- Job details
- Job application
- Job reporting
- Bilingual interface
- SEO
- Mobile optimization

### Employer

- Post job
- Company details
- Package selection
- Payment
- Preview
- Submission status
- Private management URL

### Admin

- Secure login
- Dashboard
- Moderation
- Jobs
- Payments
- Refunds
- Reports
- Analytics
- Packages
- Categories
- Locations
- Banners
- CMS
- Settings
- Audit logs

### Infrastructure

- Supabase
- Payment gateway
- Email
- Turnstile
- Cloudflare
- Vercel deployment
- GitHub repository

---

# 66. DO NOT BUILD

Do not require:

- Job seeker accounts
- Employer accounts
- Candidate profiles
- Resume database
- Complex messaging
- Internal chat
- Social networking
- Complex recruitment ATS

These can be future phases.

---

# 67. CODE QUALITY

Use:

- TypeScript strict mode
- ESLint
- Proper error handling
- Typed database models
- Reusable components
- Reusable services
- Server-side validation
- Environment variables
- Clear folder structure
- No duplicated business logic
- No hard-coded pricing
- No fake payment success
- No fake analytics
- No fake admin actions

Do not suppress TypeScript errors to force deployment.

Production builds must fail on type errors.

---

# 68. ERROR HANDLING

Create friendly error pages for:

- 404
- 500
- Payment failed
- Payment expired
- Payment cancelled
- Job expired
- Job not found
- Invalid management link
- Refund pending
- Refund failed

Errors should not expose stack traces or secrets.

---

# 69. LOADING STATES

Use skeleton loaders for:

- Job lists
- Job detail
- Admin dashboard
- Payment status
- Search results

Avoid full-page loading spinners wherever possible.

---

# 70. EMPTY STATES

Create useful empty states.

Examples:

> No jobs found.

> Belum ada lowongan untuk kategori ini.

> Try another keyword or location.

Do not show a blank page.

---

# 71. SEARCH ENGINE PERFORMANCE

Use server-side search.

Do not load all jobs into browser memory.

Support:

- Keyword search
- Title
- Company
- Skills
- Location
- Category

Initially PostgreSQL full-text/trigram search is sufficient.

Do not introduce Elasticsearch or Algolia unless traffic eventually justifies it.

---

# 72. DATABASE SEARCH

Optimize PostgreSQL with appropriate indexes.

Potential indexes:

- `jobs.slug`
- `jobs.status`
- `jobs.category_id`
- `jobs.location_id`
- `jobs.publication_start`
- `jobs.publication_end`
- `jobs.featured_end`
- `jobs.created_at`

Use full-text search for:

- Title
- Company
- Description
- Skills

---

# 73. SEO CONTENT STRATEGY

Create indexable pages for:

- Lowongan kerja di Bali
- Lowongan kerja Badung
- Lowongan kerja Denpasar
- Lowongan kerja Canggu
- Lowongan kerja Ubud
- Lowongan kerja hotel di Bali
- Lowongan kerja restoran Bali
- etc.

Category and location pages should automatically show relevant active jobs.

Use dynamic metadata.

Do not create thin pages with no jobs/content.

---

# 74. ADMIN ANALYTICS DEFINITIONS

Make metrics consistent.

**TOTAL JOBS:**  
All jobs ever created.

**ACTIVE JOBS:**  
Approved and within publication period.

**PENDING:**  
Paid jobs awaiting moderation.

**GROSS REVENUE:**  
Total settled payment amount.

**REFUNDS:**  
Total confirmed refunds.

**PAYMENT FEES:**  
Recorded/estimated gateway fees.

**NET REVENUE:**  
Gross revenue - payment fees - refunds.

**JOB VIEWS:**  
Unique/approximate views according to analytics implementation.

**APPLICATION CLICKS:**  
Click on any application CTA.

---

# 75. DATA PRIVACY

Collect only information necessary to:

- Process job posting
- Process payment
- Communicate with employer
- Moderate content
- Prevent abuse
- Provide analytics

Do not collect unnecessary candidate personal data because there is no candidate account.

Provide privacy policy.

---

# 76. BACKUP / RECOVERY

Architecture must allow database backups when moving to a paid Supabase plan.

Do not store critical business data only in third-party services.

Payment transaction records must exist in the application's database even though the gateway remains the payment source of truth.

---

# 77. PAYMENT RECONCILIATION

Create an admin function to compare:

Internal payment status  
vs  
Payment gateway status

Admin should be able to see discrepancies.

Example:

```text
Internal:
PAYMENT_PENDING

Gateway:
SETTLED

Action:
Reconcile
```

This is important because payment webhooks can fail or be delayed.

---

# 78. REFUND RECONCILIATION

Same principle.

Internal:

`REFUND_PENDING`

Gateway:

`REFUNDED`

System:

Update to `REFUNDED`.

If:

Internal:

`REFUND_PENDING`

Gateway:

`FAILED`

System:

`REFUND_FAILED`

Admin gets an alert.

---

# 79. ADMIN DASHBOARD ALERTS

Show actionable alerts:

- 12 jobs waiting for review
- 3 refunds require attention
- 4 suspicious submissions
- 2 payment discrepancies
- 5 jobs expiring today

Make alerts clickable.

---

# 80. DEPLOYMENT

The project must be deployable through:

**GitHub → Vercel**

Environment variables:

```text
NEXT_PUBLIC_SITE_URL
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
PAYMENT_PROVIDER
MIDTRANS_SERVER_KEY
MIDTRANS_CLIENT_KEY
MIDTRANS_ENVIRONMENT
RESEND_API_KEY
EMAIL_FROM
TURNSTILE_SITE_KEY
TURNSTILE_SECRET_KEY
NEXT_PUBLIC_ANALYTICS_ID
```

Never expose server-side secrets through `NEXT_PUBLIC_*` variables.

---

# 81. ENVIRONMENT SEPARATION

Support:

- Development
- Staging
- Production

Payment provider must support sandbox/testing.

Never accidentally use production payment credentials in development.

---

# 82. TESTING

Create tests for:

- Job creation
- Job validation
- Payment creation
- Payment webhook
- Duplicate webhook
- Payment success
- Payment failure
- Admin approval
- Admin rejection
- Refund request
- Duplicate refund request
- Refund webhook
- Job expiration
- Featured expiration
- Search
- Authorization
- Private management token
- Language detection

Critical payment/refund flows require integration testing.

---

# 83. ACCEPTANCE CRITERIA

The application is not considered complete until:

1. A visitor can search jobs without logging in.
2. A visitor can open a job without logging in.
3. A visitor can apply without logging in.
4. An employer can submit a job without an account.
5. Employer can select a package.
6. Employer can pay.
7. Payment is verified server-side.
8. Paid job enters moderation.
9. Admin can approve.
10. Approved job becomes public.
11. Admin can reject.
12. Rejected paid job triggers refund.
13. Refund status is tracked.
14. Admin can manage packages.
15. Admin can change prices without code.
16. Admin can manage banners.
17. Admin can manage CMS.
18. Admin can view revenue.
19. Admin can view refunds.
20. Admin can view reports.
21. Admin actions are logged.
22. Site works on mobile.
23. Site supports Indonesian.
24. Site supports English.
25. Language detection works.
26. Job pages are SEO optimized.
27. JobPosting structured data is generated.
28. Expired jobs stop appearing in active listings.
29. Payment secrets are never exposed.
30. The application contains no fake production functionality.

---

# 84. FINAL DESIGN PRINCIPLE

This product should feel like:

> A fast, modern Bali job marketplace.

Not:

> An old-fashioned job board.

The public user should understand the site in approximately 3 seconds.

The employer should be able to submit a vacancy in approximately 3-5 minutes.

The admin should be able to moderate a job in under 1 minute.

The job seeker should be able to find and apply to a relevant job in under 2 minutes.

Speed, simplicity and trust are more important than having hundreds of features.

Build the foundation correctly so additional recruitment and advertising products can be added later without rewriting the core system.
