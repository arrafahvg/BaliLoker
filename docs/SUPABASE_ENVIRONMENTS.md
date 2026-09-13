# Supabase Environments (BaliKerja)

BaliKerja uses two Supabase projects. This file maps them so agents and humans
never confuse staging with production. Secret keys live ONLY in the gitignored
`web/.supabase-envs.local` file and are never committed here.

## The two projects

| Stage        | Supabase project URL                       | Default target? |
|--------------|--------------------------------------------|-----------------|
| **STAGING**  | `https://zkmlflyxgrvplvfqwvpp.supabase.co` | **YES — always default** |
| **PRODUCTION** | `https://gahusuyqowyruuxinbcl.supabase.co` | NO — only on explicit owner request |

## Rules for agents

1. Default **everything to STAGING** unless the owner explicitly asks to touch PRODUCTION.
2. **Never insert/publish job data to PRODUCTION** without an explicit owner request.
3. The importer `web/scripts/seed-hhrma-jobs.mjs` **refuses to run against any
   non-staging project** unless the env var `ALLOW_PRODUCTION=1` is set.
4. When the owner says *push to staging*, target `zkmlflyxgrvplvfqwvpp`.
   When they say *push to production*, target `gahusuyqowyruuxinbcl`.
   Verify `NEXT_PUBLIC_SUPABASE_URL` in the active env **before** running any write script.
5. `web/.env.local` is the local env used by the dev server and scripts — check its
   `NEXT_PUBLIC_SUPABASE_URL` before running anything that writes.

## Keys

- `web/.supabase-envs.local` (gitignored by `*.local` and an explicit `.gitignore`
  entry) holds BOTH projects’ URL, anon key, and service-role key. Read from there
  when a key is needed; never bake keys into committed files.

## Apply contact policy (2026-09-13)

HHRMA-sourced listings must **not** use `mail@hhrmabali.com` as the apply email.
Applications happen via the external posting (`apply_url`) and, where the source
publishes one, `apply_whatsapp`. `apply_email` is left `NULL` for these listings.
