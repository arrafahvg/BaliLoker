const fs = require("fs");
for (const l of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}
const { createClient } = require("@supabase/supabase-js");
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const D = 86400000;

(async () => {
  const { data: pk } = await svc.from("job_packages").select("code,duration_days,features").order("sort_order");
  console.log("PART 1 - packages at 30 (030 updates these):", pk.filter((p) => p.duration_days === 30).length, "of", pk.length);
  for (const p of pk) {
    console.log("   " + p.code + " = " + p.duration_days + "d | features contains '30 days live': " + (p.features || []).includes("30 days live"));
  }

  const { data: jobs } = await svc.from("jobs").select("id,status,publication_start,publication_end");
  const live = (jobs || []).filter((j) => j.status === "PUBLISHED" && j.publication_start && j.publication_end);
  const wouldRebase = live.filter((j) => Date.parse(j.publication_end) <= Date.parse(j.publication_start) + 31 * D);
  console.log("PART 2 - PUBLISHED rows 030 would re-base:", wouldRebase.length, "of", live.length);
  console.log("   preserved (already extended past 31d):", live.length - wouldRebase.length);
  console.log("   non-PUBLISHED rows untouched:", (jobs || []).filter((j) => j.status !== "PUBLISHED").length);
  console.log("   PUBLISHED with NULL dates (untouched by guard):", (jobs || []).filter((j) => j.status === "PUBLISHED" && (!j.publication_start || !j.publication_end)).length);

  const after = wouldRebase.map((j) => Date.parse(j.publication_start) + 90 * D);
  const now = Date.now();
  console.log("   after re-base, all still in the future:", after.every((t) => t > now));
})();
