/* eslint-disable @typescript-eslint/no-require-imports */
// Parses a `wrangler tail --format json` log and prints the CPU cost per
// request path.
//
// Usage: node scripts/parse-cpu-log.mjs [pathToLog]
import fs from "node:fs";

const file = process.argv[2] || (process.env.TEMP + "/cpu2.jsonl");
const raw = fs.readFileSync(file, "utf8");

// wrangler writes pretty-printed JSON objects back to back, so the log is
// scanned for balanced objects rather than split on newlines.
const events = [];
let depth = 0;
let start = -1;
let inString = false;
let escaped = false;
for (let i = 0; i < raw.length; i++) {
  const ch = raw[i];
  if (inString) {
    if (escaped) escaped = false;
    else if (ch === "\\") escaped = true;
    else if (ch === '"') inString = false;
    continue;
  }
  if (ch === '"') {
    inString = true;
    continue;
  }
  if (ch === "{") {
    if (depth === 0) start = i;
    depth++;
  } else if (ch === "}") {
    depth--;
    if (depth === 0 && start >= 0) {
      try {
        const o = JSON.parse(raw.slice(start, i + 1));
        if (o && o.cpuTime !== undefined) events.push(o);
      } catch {
        /* not a complete JSON object */
      }
      start = -1;
    }
  }
}

const byPath = new Map();
for (const e of events) {
  const url = e.event?.request?.url || "";
  let key = "?";
  try {
    const u = new URL(url);
    key = u.pathname + (u.search || "");
  } catch {
    /* keep the raw url */
  }
  if (!byPath.has(key)) byPath.set(key, []);
  byPath.get(key).push(e);
}

const mid = (a) => a[Math.floor(a.length / 2)];
console.log("path".padEnd(38) + "n    cpu min/med/max (ms)      wall med   outcome");
for (const [key, list] of byPath) {
  const cpu = list.map((x) => x.cpuTime).sort((a, b) => a - b);
  const wall = list.map((x) => x.wallTime).sort((a, b) => a - b);
  const outcomes = [...new Set(list.map((x) => x.outcome))].join(",");
  console.log(
    key.padEnd(38) +
      String(list.length).padEnd(5) +
      `${cpu[0]}/${mid(cpu)}/${cpu[cpu.length - 1]}`.padEnd(24) +
      String(mid(wall)).padEnd(11) +
      outcomes
  );
}
const all = events.map((e) => e.cpuTime).sort((a, b) => a - b);
if (all.length) {
  console.log(
    `\nOVERALL n=${all.length}  cpu min/med/max = ${all[0]}/${mid(all)}/${all[all.length - 1]} ms  ` +
      `p90=${all[Math.floor(all.length * 0.9)]} ms`
  );
} else {
  console.log("No CPU events captured.");
}
