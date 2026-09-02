# BaliKerja — Documentation

This folder holds the project's guiding specification and the living build tracker.

## Contents

- [`BALI_KERJA_BUILD_SPEC.md`](BALI_KERJA_BUILD_SPEC.md) — Canonical product & build specification (V1 scope, acceptance criteria, tech stack, state machines, database schema, payment flow, security, SEO, analytics, etc.). This file is the **single source of truth and is never modified**; everything else references it.
- [`BUILD_TRACKER.md`](BUILD_TRACKER.md) — Living status matrix mapping every feature, spec section (§1–§84), acceptance criterion (#1–#30), data-model table, and payment-economic item to a build status. Update its `Status` columns as work progresses.
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — *(to be created at Next.js migration kickoff)* system architecture, API routes, Supabase schema, payment abstraction wiring.

## For building agents

1. Read `BALI_KERJA_BUILD_SPEC.md` in full before writing any code.
2. Use `BUILD_TRACKER.md` to pick the next `NOT STARTED` item, flip it to `IN PROGRESS`, then to `DONE`.
3. Keep `BALI_KERJA_BUILD_SPEC.md` unchanged; record design decisions/learnings in the tracker `Notes` columns or in `docs/ARCHITECTURE.md`.

## Project direction

`BaliKerja` is moving from the legacy Base44/Vite stack to the spec-mandated stack: **Next.js 15 App Router + TypeScript strict + Tailwind CSS + shadcn/ui + Supabase (PostgreSQL) + Cloudflare Turnstile + Midtrans (provider-abstracted) + Resend + Vercel.** See the root `README.md` for local setup and environment variables.

The legacy Base44 frontend (`/src` as it currently stands) is **not reused** for V1. It is retained only as a reference for UI patterns and bilingual (id/en) copy; the new implementation follows the spec stack above.
