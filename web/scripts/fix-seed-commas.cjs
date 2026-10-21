/* eslint-disable @typescript-eslint/no-require-imports */
// One-off repair: the `job_categories` seed block in supabase/schema.sql and
// supabase/production-setup.sql is missing the trailing comma that separates
// its 31 rows, which makes the whole file a SYNTAX error. A database built
// from either file therefore fails to apply.
//
// This adds the missing comma to every row except the last of that block.
//
// Usage: node scripts/fix-seed-commas.cjs
const fs = require("fs");
const path = require("path");

const FILES = ["supabase/schema.sql", "supabase/production-setup.sql"];
const ANCHOR = "insert into public.job_categories (slug, name, name_en, icon, sort_order) values";
const TAIL = "on conflict (slug) do nothing;";

for (const file of FILES) {
  const full = path.join(__dirname, "..", file);
  let s = fs.readFileSync(full, "utf8");
  const a = s.indexOf(ANCHOR);
  const b = s.indexOf(TAIL, a);
  if (a < 0 || b < 0) {
    console.log(`${file}: block not found — skipped`);
    continue;
  }

  const block = s.slice(a, b + TAIL.length);
  // A row is `)` followed by a newline and the next row's `(`. It needs a comma.
  const fixed = block.replace(/\)(?=\r?\n\s*\()/g, "),");
  const before = (block.match(/\)(?=\r?\n\s*\()/g) || []).length;
  const after = (fixed.match(/\)(?=\r?\n\s*\()/g) || []).length;

  s = s.slice(0, a) + fixed + s.slice(b + TAIL.length);
  fs.writeFileSync(full, s, "utf8");
  console.log(`${file}: ${before} row(s) fixed, ${after} still missing`);
}
