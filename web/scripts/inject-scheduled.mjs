// Injects a Cloudflare `scheduled` handler into the OpenNext-generated worker
// so the Wrangler cron trigger (wrangler.jsonc "triggers") actually invokes the
// app's maintenance route. `.open-next/worker.js` is a build artifact recreated
// on every build, so this MUST run after `opennextjs-cloudflare build`.
//
// The scheduled event makes an authenticated self-fetch to
// `/api/cron/maintenance` (mirrors the previous Vercel cron behaviour).
import { readFileSync, writeFileSync } from "node:fs";

const TARGET = ".open-next/worker.js";
const MARKER = "export default {";

let code = readFileSync(TARGET, "utf8");

if (/export async function scheduled/.test(code)) {
  console.log("[cron] scheduled handler already injected — skipping");
  process.exit(0);
}

const scheduledHandler = `export async function scheduled(event, env, ctx) {
  // Cloudflare Cron Trigger fires this handler at the schedule in wrangler.jsonc.
  // Self-fetch the app's maintenance route (needs PUBLIC_URL + CRON_SECRET).
  const base = env.PUBLIC_URL || "";
  if (!base) {
    console.log("[cron] PUBLIC_URL unset — skipping maintenance run");
    return;
  }
  const secret = env.CRON_SECRET || "";
  const headers = secret ? { Authorization: "Bearer " + secret } : {};
  try {
    const res = await fetch(base + "/api/cron/maintenance", { method: "GET", headers });
    console.log("[cron] /api/cron/maintenance -> " + res.status);
  } catch (e) {
    console.log("[cron] error: " + (e && e.message ? e.message : String(e)));
  }
}

`;

const idx = code.lastIndexOf(MARKER);
if (idx < 0) {
  console.error("[cron] could not find '" + MARKER + "' in worker.js — aborting");
  process.exit(1);
}

code = code.slice(0, idx) + scheduledHandler + code.slice(idx);
writeFileSync(TARGET, code);
console.log("[cron] scheduled handler injected into " + TARGET);