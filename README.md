# BaliKerja — Bali Public Job Portal

A production-ready, mobile-first, bilingual (Indonesian / English) public job marketplace focused on Bali, Indonesia.

> **Source of truth:** the complete product specification lives in [`docs/BALI_KERJA_BUILD_SPEC.md`](docs/BALI_KERJA_BUILD_SPEC.md).
> **Progress tracking:** `docs/BUILD_TRACKER.md` maps every feature and acceptance criterion to a build status.

This project is being built to that specification. It migrates **away from the legacy Base44/Vite stack** to the spec-mandated stack below.

## Tech stack

| Layer | Choice |
|-------|--------|
| Frontend | Next.js 15 (App Router) + TypeScript (strict) |
| Styling | Tailwind CSS 3 |
| UI | shadcn/ui + Radix primitives |
| Icons | Lucide |
| Database | Supabase PostgreSQL |
| Auth | Supabase Auth (admin only) |
| Storage | Supabase Storage |
| Hosting | Vercel (portable elsewhere) |
| Bot protection | Cloudflare Turnstile |
| Payments | Midtrans (provider-abstracted; Xendit addable later) |
| Email | Resend (editable templates via CMS) |
| Charts | Recharts |
| Analytics | privacy-conscious (GA optional) |
| Source control | GitHub |

## Project status

The legacy Base44/Vite frontend is retained only as a **reference** for UI patterns and bilingual (id/en) copy — it is **not reused** for V1. Implementation follows the spec stack above. See `docs/BUILD_TRACKER.md` for what is built and what remains.

## Environment variables

Copy `.env.example` (to be created at migration kickoff) and fill values for environment: Development / Staging / Production.

```text
NEXT_PUBLIC_SITE_URL
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY        # never client-exposed
PAYMENT_PROVIDER                 # e.g. midtrans | xendit
MIDTRANS_SERVER_KEY              # secret
MIDTRANS_CLIENT_KEY
MIDTRANS_ENVIRONMENT            # sandbox | production
RESEND_API_KEY
EMAIL_FROM
TURNSTILE_SITE_KEY
TURNSTILE_SECRET_KEY
NEXT_PUBLIC_ANALYTICS_ID
```

**Never expose** `SUPABASE_SERVICE_ROLE_KEY`, `MIDTRANS_SERVER_KEY`, `RESEND_API_KEY`, or `TURNSTILE_SECRET_KEY` through any `NEXT_PUBLIC_*` variable or client bundle.

## Development

Commands will be added here as the Next.js migration starts. For now, read the spec and tracker in `docs/`.

## Legal

See `docs/BALI_KERJA_BUILD_SPEC.md` §61 (About, Terms, Privacy, Refund Policy, Posting Guidelines, Disclaimer, FAQ).
