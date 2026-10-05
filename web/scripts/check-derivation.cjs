const fs = require("fs");
for (const l of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}
const { createClient } = require("@supabase/supabase-js");
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

// Mirror of effectiveTier() in lib/repositories/public-jobs.ts
function effectiveTier(purchased, featuredEnd) {
  if (!purchased || purchased === "normal") return "normal";
  if (!featuredEnd) return "normal";
  const end = Date.parse(featuredEnd);
  if (Number.isNaN(end)) return "normal";
  return end > Date.now() ? purchased : "normal";
}

(async () => {
  const { data } = await svc.from("jobs")
    .select("title,status,featured_end,job_packages(tier)")
    .eq("status", "PUBLISHED");
  const live = data || [];
  let demoted = 0, kept = 0;
  const demotedList = [];
  for (const j of live) {
    const bought = (j.job_packages && j.job_packages.tier) || "normal";
    const now = effectiveTier(bought, j.featured_end);
    if (now !== bought) {
      demoted++;
      demotedList.push(bought + " -> normal: " + j.title + " (ended " + Math.round((Date.now() - Date.parse(j.featured_end)) / 864e5) + "d ago)");
    } else if (bought !== "normal") kept++;
  }
  console.log("PUBLISHED:", live.length);
  console.log("demoted to normal (window expired):", demoted);
  for (const l of demotedList) console.log("   -", l);
  console.log("still featured/premium (window open):", kept);
  const prem = live.filter((j) => j.job_packages && j.job_packages.tier === "premium");
  console.log("premium total:", prem.length, "| premium demoted:",
    prem.filter((j) => effectiveTier("premium", j.featured_end) !== "premium").length, "(expect 0)");
})();
