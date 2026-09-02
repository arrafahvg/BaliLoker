/* eslint-disable @typescript-eslint/no-require-imports */
// One-off DB connection check (safe to delete). Verifies anon + service role
// access against the Supabase project configured in .env.local.
const fs = require("fs");
for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}
const { createClient } = require("@supabase/supabase-js");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const svc = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY);

(async () => {
  const a = await anon.from("job_packages").select("code,price_idr,duration_days").order("sort_order");
  console.log("ANON packages:", a.error ? "ERR " + a.error.message : JSON.stringify(a.data));

  const c = await anon.from("job_categories").select("slug", { count: "exact", head: true });
  console.log("ANON categories count:", c.count ?? "ERR " + (c.error && c.error.message));

  const l = await anon.from("job_locations").select("slug", { count: "exact", head: true });
  console.log("ANON locations count:", l.count ?? "ERR " + (l.error && l.error.message));

  const ad = await svc.from("admins").select("email,role,is_active");
  console.log("SVC admins:", ad.error ? "ERR " + ad.error.message : JSON.stringify(ad.data));

  const b = await svc.storage.listBuckets();
  console.log("SVC buckets:", b.error ? "ERR " + b.error.message : JSON.stringify(b.data.map((x) => x.name)));
})();
