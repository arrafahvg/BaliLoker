/* eslint-disable @typescript-eslint/no-require-imports */
// Measures the Cloudflare CPU cost of a few /jobs requests against the
// deployed Worker, using `wrangler tail`.
//
// The requests are spaced out on purpose: a burst exhausts the account's CPU
// allowance and the Worker starts answering 503 (Cloudflare error 1102),
// which would make the measurement meaningless.
//
// Usage: node scripts/measure-search-cpu.mjs [baseUrl]
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const base = process.argv[2] || "https://bali-kerja.com";
const ROUNDS = Number(process.argv[3] || 3);
const PATHS = [
  "/jobs",
  "/jobs?q=chef",
  "/jobs?q=barista",
  "/jobs?q=waitress",
  "/jobs?q=chef%2Cbarista",
  "/jobs?page=2",
  "/jobs?category=restaurant-fnb",
];

const logFile = path.join(os.tmpdir(), "bali_cpu_measure.jsonl");
fs.writeFileSync(logFile, "");

// `wrangler tail` is started through the shell with a redirect: passing file
// descriptors to spawn() is not portable to Windows.
const tail = spawn(
  "cmd.exe",
  ["/c", `npx wrangler tail --format json > "${logFile}" 2>&1`],
  { cwd: process.cwd(), stdio: "ignore", detached: false }
);
tail.on("error", (e) => console.error("tail failed:", e.message));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(15000); // let the tail connect

const sizes = new Map();
for (let round = 0; round < ROUNDS; round++) {
  for (const p of PATHS) {
    try {
      const t0 = Date.now();
      const res = await fetch(base + p);
      const body = await res.text();
      const cards = (body.match(/href="\/jobs\//g) || []).length;
      const key = p.padEnd(34);
      console.log(
        `${key} ${String(res.status).padEnd(5)} ${String(Date.now() - t0).padEnd(6)}ms  ` +
          `bytes=${String(body.length).padEnd(8)} cards=${cards}`
      );
      const prev = sizes.get(p) || [];
      prev.push(body.length);
      sizes.set(p, prev);
    } catch (e) {
      console.log(`${p.padEnd(34)} ERR ${e.message}`);
    }
    await sleep(5000); // spacing: a burst would exhaust the CPU allowance
  }
}

await sleep(8000);
tail.kill();

// Parse the tail output: wrangler writes one JSON object per line, but the
// stream can contain non-JSON noise, so each line is parsed on its own.
const lines = fs.readFileSync(logFile, "utf8").split("\n");
const events = [];
for (const line of lines) {
  const i = line.indexOf("{");
  if (i < 0) continue;
  try {
    const o = JSON.parse(line.slice(i));
    if (o && o.cpuTime !== undefined) events.push(o);
  } catch {
    /* not a JSON line */
  }
}

console.log("\n=== CPU per request (Cloudflare tail) ===");
const byPath = new Map();
for (const e of events) {
  const url = (e.event?.request?.url) || "";
  const u = new URL(url);
  const key = u.pathname + (u.search || "");
  if (!byPath.has(key)) byPath.set(key, []);
  byPath.get(key).push(e);
}
for (const [key, list] of byPath) {
  const cpu = list.map((x) => x.cpuTime).sort((a, b) => a - b);
  const wall = list.map((x) => x.wallTime).sort((a, b) => a - b);
  const mid = (a) => a[Math.floor(a.length / 2)];
  const outcomes = [...new Set(list.map((x) => x.outcome))].join(",");
  console.log(
    `${key.padEnd(36)} n=${list.length}  cpu[min/med/max]=${cpu[0]}/${mid(cpu)}/${cpu[cpu.length - 1]}ms  ` +
      `wall[med]=${mid(wall)}ms  outcome=${outcomes}`
  );
}
const all = events.map((e) => e.cpuTime).sort((a, b) => a - b);
if (all.length) {
  console.log(
    `\nOVERALL n=${all.length}  cpu min/med/max = ${all[0]}/${all[Math.floor(all.length / 2)]}/${all[all.length - 1]} ms`
  );
} else {
  console.log("\nNo CPU events captured.");
}
