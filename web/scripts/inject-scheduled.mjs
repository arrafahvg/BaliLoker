/**
 * Injects a Cloudflare Cron `scheduled()` handler into the OpenNext worker
 * bundle (.open-next/worker.js). Cloudflare cron triggers fire `scheduled()`,
 * not an HTTP GET, so we self-fetch the app's maintenance route using
 * PUBLIC_URL + CRON_SECRET from the worker env.
 *
 * Idempotent: skips if the bundle already exports `scheduled`.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const WORKER = path.resolve(".open-next/worker.js");

const SCHEDULED = `export async function scheduled(event, env, ctx) {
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

const worker = await readFile(WORKER, "utf8");
if (worker.includes("export async function scheduled")) {
  console.log("[inject-scheduled] worker.js already exports scheduled — nothing to do");
} else {
  await writeFile(WORKER, SCHEDULED + worker);
  console.log("[inject-scheduled] scheduled() handler prepended to .open-next/worker.js");
}
