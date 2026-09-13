/**
 * CI helper: reports SET/EMPTY presence (and lengths) for the NEXT_PUBLIC_*
 * build-time secrets without ever printing their values.
 * Usage: node scripts/ci-check-env.mjs
 */
const KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
];
let failed = false;
for (const k of KEYS) {
  const v = process.env[k];
  console.log(`${k} ${v ? `SET(${v.length})` : "EMPTY"}`);
  if (!v) failed = true;
}
process.exit(failed ? 1 : 0);