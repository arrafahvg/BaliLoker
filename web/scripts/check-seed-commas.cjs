/* eslint-disable @typescript-eslint/no-require-imports */
// Checks the seed INSERT statements in supabase/schema.sql and
// supabase/production-setup.sql for rows that are missing the trailing comma
// that separates them from the next row.
//
// A multi-row `insert ... values (...), (...), (...)` needs a comma after every
// row except the last. A missing comma is a SYNTAX error, so the whole file
// fails to apply — which means a database built from these files silently
// ends up missing every row after the break.
//
// Usage: node scripts/check-seed-commas.cjs
const fs = require("fs");
const path = require("path");

const FILES = ["supabase/schema.sql", "supabase/production-setup.sql"];

/** Statements whose VALUES rows are split across lines. */
function findBreaks(file) {
  const lines = fs.readFileSync(path.join(__dirname, "..", file), "utf8").split(/\r?\n/);
  const breaks = [];
  let inValues = false;
  let depth = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!inValues) {
      if (/\bvalues\s*$/i.test(line) && !/\)\s*;?\s*$/.test(trimmed)) {
        inValues = true;
        depth = 0;
      }
      continue;
    }

    // Track parenthesis depth so the closing row of the VALUES list is found.
    for (const ch of line) {
      if (ch === "(") depth++;
      else if (ch === ")") depth--;
    }

    if (depth < 0) {
      inValues = false;
      continue;
    }

    // A row that closes at depth 0 must end with a comma unless it is the last
    // row of the statement (the one followed by "on conflict"/";").
    const closesRow = depth === 0 && trimmed.endsWith(")");
    if (!closesRow) continue;

    const next = (lines[i + 1] || "").trim();
    const nextStartsRow = next.startsWith("(");
    if (!nextStartsRow) continue; // last row of the block

    if (!trimmed.endsWith("),")) {
      breaks.push({ line: i + 1, text: trimmed.slice(0, 90) });
    }
  }
  return breaks;
}

let total = 0;
for (const file of FILES) {
  const breaks = findBreaks(file);
  total += breaks.length;
  console.log(`\n${file}: ${breaks.length} row(s) missing a trailing comma`);
  for (const b of breaks) console.log(`  line ${b.line}: ${b.text}`);
}
console.log(`\nTOTAL: ${total}`);
process.exit(total === 0 ? 0 : 1);
