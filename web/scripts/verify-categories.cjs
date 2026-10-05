/* eslint-disable @typescript-eslint/no-require-imports */
// Read-only verification of the category taxonomy after migration 029.
// Safe to run and re-run: it only SELECTs.
const fs = require("fs");
for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}
const { createClient } = require("@supabase/supabase-js");
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const NEW_SLUGS = [
  "property-maintenance", "housekeeping", "spa-wellness", "accounting-tax",
  "legal-compliance", "procurement", "content-social-media", "translation",
  "teaching", "beauty-wellness", "fitness-yoga", "agriculture",
];
const DROPPED = ["internship", "remote"];

(async () => {
  const { data: cats, error } = await anon.from("job_categories").select("*").order("sort_order");
  if (error) { console.log("ERR", error.message); return; }
  console.log("=== 029: job_categories (anon read) ===");
  console.log(" rows:", cats.length, "(expected 32)");

  const byslug = new Map(cats.map((c) => [c.slug, c]));
  const missing = NEW_SLUGS.filter((s) => !byslug.has(s));
  const stillThere = DROPPED.filter((s) => byslug.has(s));
  console.log(" 12 new categories present:", missing.length === 0 ? "yes" : "MISSING " + missing.join(", "));
  console.log(" internship + remote removed:", stillThere.length === 0 ? "yes" : "STILL PRESENT " + stillThere.join(", "));

  const noEn = cats.filter((c) => !c.name_en || !c.name_en.trim());
  const noIcon = cats.filter((c) => !c.icon || !c.icon.trim());
  console.log(" rows missing name_en:", noEn.length ? noEn.map((c) => c.slug).join(", ") : "none");
  console.log(" rows missing icon:   ", noIcon.length ? noIcon.map((c) => c.slug).join(", ") : "none");

  // Indonesian labels must not simply be the old English seed values.
  const untranslated = cats.filter((c) => c.name_en && c.name_en.trim() === c.name.trim() && !/^(Spa & Wellness|Housekeeping|Freelance|Fitness & Yoga)$/.test(c.name.trim()));
  console.log(" name === name_en (excluding intentionally identical labels):",
    untranslated.length ? untranslated.map((c) => c.slug).join(", ") : "none");

  console.log("\n=== integrity ===");
  const { data: jobs } = await svc.from("jobs").select("id,category_id,category_slugs,status");
  const known = new Set(cats.map((c) => c.slug));
  const orphans = new Set();
  for (const j of jobs || []) {
    for (const s of (Array.isArray(j.category_slugs) ? j.category_slugs : [])) {
      if (s && !known.has(s)) orphans.add(s);
    }
  }
  console.log(" orphan slugs on jobs:", orphans.size ? [...orphans].join(", ") : "none");

  const { data: live } = await svc.from("jobs").select("id,category_id,category_slugs,status").eq("status", "PUBLISHED");
  const empty = cats.filter((c) => !(live || []).some((j) =>
    (Array.isArray(j.category_slugs) && j.category_slugs.length ? j.category_slugs : []).includes(c.slug)
    || (j.category_id && byslug.get(c.slug) && byslug.get(c.slug).id === j.category_id)
  ));
  console.log(" categories with 0 published jobs (these now 404 by design):", empty.length);
  for (const c of empty) console.log("   -", c.slug);
})();
