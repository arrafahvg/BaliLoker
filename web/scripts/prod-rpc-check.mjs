/* eslint-disable @typescript-eslint/no-require-imports */
// Checks whether `public.search_jobs` (migration 035) exists in the PRODUCTION
// database, and what it returns.
//
// Usage: node scripts/prod-rpc-check.mjs
import fs from "fs";

const env = {};
for (const l of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^\s*([A-Za-z_0-9]+)\s*=\s*(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["\x27]|["\x27]$/g, "");
}
const U = env.NEXT_PUBLIC_SUPABASE_URL;
const K = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const H = { apikey: K, Authorization: "Bearer " + K, "Content-Type": "application/json" };

const call = async (body) => {
  const r = await fetch(U + "/rest/v1/rpc/search_jobs", { method: "POST", headers: H, body: JSON.stringify(body) });
  return { status: r.status, text: await r.text() };
};

for (const body of [
  { p_keyword: "chef" },
  { p_keyword: "chef", p_limit: 24, p_offset: 24 },
  { p_limit: 24 },
  // An EMPTY filter array must mean "no filter" (not "match nothing"). This
  // is the behaviour of `public.search_filter_array`, so it identifies the
  // deployed function version.
  { p_categories: [], p_limit: 200 },
  // The limit is clamped to 100.
  { p_limit: 5000 },
  // A keyword with a comma is OR-ed.
  { p_keyword: "chef,barista", p_limit: 50 },
  // A keyword with a comma and a space is OR-ed too.
  { p_keyword: "chef, barista", p_limit: 50 },
  // Malformed input must not raise.
  { p_keyword: "!!!", p_limit: 10 },
  { p_keyword: "x%,id.not.is.null", p_limit: 10 },
  // A location filter.
  { p_locations: ["badung"], p_limit: 5 },
  // Only the live paid placements.
  { p_featured: true, p_limit: 50 },
]) {
  const r = await call(body);
  let summary = r.text.slice(0, 200);
  if (r.status === 200) {
    try {
      const rows = JSON.parse(r.text);
      summary = `${rows.length} rows, total_count=${rows[0]?.total_count}, first="${rows[0]?.title}"`;
    } catch {
      /* keep the raw text */
    }
  }
  console.log(JSON.stringify(body).padEnd(58), "->", r.status, summary);
}

// Which RPCs does the live PostgREST schema know about?
const spec = await fetch(U + "/rest/v1/", { headers: { ...H, Accept: "application/openapi+json" } });
if (spec.ok) {
  const paths = Object.keys((await spec.json()).paths || {}).filter((p) => p.startsWith("/rpc/"));
  console.log("\nRPCs in the live schema:", paths.map((p) => p.replace("/rpc/", "")).join(", "));
}
