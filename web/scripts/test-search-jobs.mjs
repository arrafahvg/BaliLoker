/* eslint-disable @typescript-eslint/no-require-imports */
// Exercises public.search_jobs() against the local test database, which is
// loaded with the REAL published jobs from production (see
// scripts/seed-local-test-db.mjs). It checks the behaviour the /jobs page
// depends on: keyword matching, the comma/OR rule, the filters, the ranking,
// the pagination and the total count.
//
// Usage: node scripts/test-search-jobs.mjs
import { Client } from "pg";

const client = new Client({
  host: "localhost",
  user: "postgres",
  password: "postgres",
  database: process.env.PGDATABASE || "balikerja_test",
});
await client.connect();

let failures = 0;
let checks = 0;
function check(name, actual, expected) {
  checks++;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failures++;
    console.log(`  FAIL ${name}\n       expected ${JSON.stringify(expected)}\n       actual   ${JSON.stringify(actual)}`);
  } else {
    console.log(`  ok   ${name} = ${JSON.stringify(actual)}`);
  }
}
function checkTrue(name, cond, detail = "") {
  check(name + (detail ? " (" + detail + ")" : ""), !!cond, true);
}

async function search(args = {}) {
  // Named arguments, exactly as the application calls the function: the
  // parameter NAMES are part of the contract, and it spares every caller from
  // having to know the positional order.
  const { rows } = await client.query("select * from public.search_jobs(" +
    "p_keyword => $1, p_locations => $2, p_areas => $3, p_categories => $4, " +
    "p_types => $5, p_work_modes => $6, p_experience => $7, p_education => $8, " +
    "p_featured => $9, p_sort => $10, p_limit => $11, p_offset => $12)",
    [
      args.keyword ?? null,
      args.locations ?? null,
      args.areas ?? null,
      args.categories ?? null,
      args.types ?? null,
      args.workModes ?? null,
      args.experience ?? null,
      args.education ?? null,
      args.featured ?? false,
      args.sort ?? "recommended",
      args.limit ?? 24,
      args.offset ?? 0,
    ]
  );
  return rows;
}

console.log("\n== keyword matching (config: simple) ==");
for (const [kw, expected] of [["chef", 11], ["barista", 7], ["waitress", 12], ["kitchen", 12], ["restoran", 3]]) {
  const r = await search({ keyword: kw });
  check(`"${kw}" total`, Number(r[0]?.total_count ?? 0), expected);
}

console.log("\n== comma = OR ==");
const chef = await search({ keyword: "chef" });
const barista = await search({ keyword: "barista" });
const both = await search({ keyword: "chef,barista" });
const bothSpaced = await search({ keyword: "chef, barista" });
check("chef,barista total", Number(both[0]?.total_count ?? 0), Number(chef[0].total_count) + Number(barista[0].total_count));
check("chef, barista total (same)", Number(bothSpaced[0]?.total_count ?? 0), Number(both[0].total_count));
checkTrue("chef,barista returns rows", both.length > 0, `${both.length} rows`);

console.log("\n== space = AND (websearch default) ==");
const andBoth = await search({ keyword: "chef barista" });
check("chef barista total", Number(andBoth[0]?.total_count ?? 0), 0);

console.log("\n== malformed / hostile input never throws ==");
for (const kw of ["!!!", "'''", "x%,id.not.is.null", "a & b | c", "  ", "\\", "chef; drop table jobs", "%_%", "()", "::text"]) {
  const r = await search({ keyword: kw });
  checkTrue(`"${kw}" returns without error`, Array.isArray(r), `${r.length} rows`);
}
const afterAttack = await search({ keyword: "chef" });
check("jobs table intact after injection attempt", Number(afterAttack[0]?.total_count ?? 0), 11);

console.log("\n== ranking: title matches outrank description-only matches ==");
const ranked = await search({ keyword: "chef" });
const titles = ranked.map((r) => r.title);
const chefTitle = titles.findIndex((t) => /chef/i.test(t));
checkTrue("a title containing 'chef' is in the results", chefTitle >= 0, titles.slice(0, 3).join(" | "));

console.log("\n== recommended sort: live paid placements first ==");
const rec = await search({ keyword: null, limit: 5 });
const tiers = rec.map((r) => r.package_tier);
checkTrue("first rows are live paid placements", tiers.slice(0, 2).every((t) => t === "premium" || t === "featured"), tiers.join(","));
const expiredFirst = rec.findIndex((r) => r.package_tier !== "normal" && new Date(r.featured_end) < new Date());
checkTrue("an expired placement is not pinned to the top", expiredFirst === -1 || expiredFirst >= 2, `index ${expiredFirst}`);

console.log("\n== filters ==");
const byLoc = await search({ locations: ["badung"] });
checkTrue("locations=[badung] returns rows", byLoc.length > 0, `${byLoc.length} rows`);
checkTrue("locations=[badung] all in Badung", byLoc.every((r) => r.location_name === "Badung"), [...new Set(byLoc.map((r) => r.location_name))].join(","));
const byArea = await search({ locations: ["gianyar"], areas: ["Ubud"] });
checkTrue("locations=[gianyar]+areas=[Ubud] returns rows", byArea.length > 0, `${byArea.length} rows`);
const byCat = await search({ categories: ["restaurant-fnb"] });
checkTrue("categories=[restaurant-fnb] returns rows", byCat.length > 0, `${byCat.length} rows`);
// A job can advertise SEVERAL categories, so the filter matches on the full
// `category_slugs` set. `category_slug` is the job's PRIMARY category (the
// one it was posted under), which is what the card shows.
checkTrue("categories=[restaurant-fnb] rows all carry that slug", byCat.every((r) => (r.category_slugs || []).includes("restaurant-fnb")), [...new Set(byCat.map((r) => (r.category_slugs || []).join("/")))].slice(0, 3).join(", "));
const byType = await search({ types: ["Full-time"] });
checkTrue("types=[Full-time] returns rows", byType.length > 0, `${byType.length} rows`);
checkTrue("types=[Full-time] all that type", byType.every((r) => r.type_name === "Full-time"), [...new Set(byType.map((r) => r.type_name))].join(","));
const byWork = await search({ workModes: ["onsite"] });
checkTrue("workModes=[onsite] returns rows", byWork.length > 0, `${byWork.length} rows`);
const byExp = await search({ experience: ["Min. 1 year"] });
checkTrue("experience=[Min. 1 year] returns rows", byExp.length > 0, `${byExp.length} rows`);
const byEdu = await search({ education: ["SMA/SMK"] });
checkTrue("education=[SMA/SMK] returns rows", byEdu.length > 0, `${byEdu.length} rows`);
const featured = await search({ featured: true });
checkTrue("featured=true returns only live paid placements", featured.every((r) => ["premium", "featured"].includes(r.package_tier) && new Date(r.featured_end) > new Date()), `${featured.length} rows`);
// Multiple values in one filter (the panel allows multi-select).
const multiCat = await search({ categories: ["restaurant-fnb", "retail"], limit: 200 });
checkTrue("categories=[restaurant-fnb,retail] matches either", multiCat.length > byCat.length, `${multiCat.length} rows`);
checkTrue("categories=[restaurant-fnb,retail] rows all carry one of them", multiCat.every((r) => (r.category_slugs || []).some((s) => ["restaurant-fnb", "retail"].includes(s))));
// An EMPTY array means "no filter", not "match nothing" — the whole corpus.
// The function clamps the page to 100 rows, so 100 is the expected count.
const emptyArr = await search({ categories: [], limit: 200 });
check("an empty filter array means no filter", emptyArr.length, 100);
// The same for the other multi-select filters.
const emptyTypes = await search({ types: [], limit: 200 });
check("an empty types array means no filter", emptyTypes.length, 100);

console.log("\n== branch counts for job cards ==");
const { rows: branchCountMigration } = await client.query(`
  select
    exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'jobs' and column_name = 'location_branches'
    ) as has_location_branches,
    pg_get_function_result(
      'public.search_jobs(text, text[], text[], text[], text[], text[], text[], text[], boolean, text, integer, integer)'::regprocedure
    ) like '%branch_count%' as has_branch_count
`);
if (branchCountMigration[0].has_location_branches && branchCountMigration[0].has_branch_count) {
  const branchCountJobs = await search({ limit: 100 });
  const branchIds = branchCountJobs.map((job) => job.id);
  const { rows: branchRows } = await client.query(
    "select id, location_branches, location_ids, location_id from public.jobs where id = any($1::uuid[])",
    [branchIds],
  );
  const branchRowsById = new Map(branchRows.map((job) => [job.id, job]));
  for (const job of branchCountJobs) {
    const stored = branchRowsById.get(job.id);
    const branches = Array.isArray(stored?.location_branches) ? stored.location_branches : [];
    const expected = branches.length || stored?.location_ids?.length || (stored?.location_id ? 1 : 0);
    check(`branch_count for ${job.slug}`, Number(job.branch_count), expected);
  }
  const sameRegencyBranches = branchCountJobs.find((job) => {
    const branches = branchRowsById.get(job.id)?.location_branches;
    if (!Array.isArray(branches)) return false;
    return new Set(branches.map((branch) => branch.regency)).size < branches.length;
  });
  if (sameRegencyBranches) {
    const branches = branchRowsById.get(sameRegencyBranches.id).location_branches;
    check("same-regency branches are counted separately", Number(sameRegencyBranches.branch_count), branches.length);
  } else {
    const fixture = branchCountJobs[0];
    if (fixture) {
      await client.query("begin");
      try {
        await client.query(
          "update public.jobs set location_branches = $2::jsonb where id = $1",
          [fixture.id, JSON.stringify([
            { regency: "Karangasem", area: "Mangkun" },
            { regency: "Karangasem", area: "Candidasa" },
            { regency: "Jembrana", area: "Pengambengan" },
          ])],
        );
        const simulated = await search({ limit: 100 });
        const simulatedJob = simulated.find((job) => job.id === fixture.id);
        check("three branches including two areas in one regency count as three", Number(simulatedJob?.branch_count), 3);
      } finally {
        await client.query("rollback");
      }
    }
  }
} else {
  console.log("  skip migration 040 not applied to this local database");
}

console.log("\n== sorting ==");
const newest = await search({ sort: "newest", limit: 50 });
const dates = newest.map((r) => new Date(r.publication_start).getTime());
checkTrue("newest is descending", dates.every((d, i) => i === 0 || dates[i - 1] >= d));
const salHigh = await search({ sort: "salary_high", limit: 50 });
const sals = salHigh.map((r) => r.salary_max ?? 0);
checkTrue("salary_high is descending", sals.every((s, i) => i === 0 || sals[i - 1] >= s));
const salLow = await search({ sort: "salary_low", limit: 50 });
const salLows = salLow.map((r) => r.salary_min ?? 2147483647);
checkTrue("salary_low is ascending", salLows.every((s, i) => i === 0 || salLows[i - 1] <= s));

console.log("\n== pagination ==");
const all = await search({ limit: 100 });
// `total_count` is the number of MATCHES, not the number of rows returned, so
// the page can render the pager and the "N jobs found" count from one query.
check("total_count is the total number of matches", Number(all[0].total_count), 193);
check("the page itself is capped at the limit", all.length, 100);
const p1 = await search({ limit: 10, offset: 0 });
const p2 = await search({ limit: 10, offset: 10 });
check("page 1 size", p1.length, 10);
check("page 2 size", p2.length, 10);
checkTrue("pages do not overlap", !p1.some((a) => p2.some((b) => a.id === b.id)));
check("both pages report the same total", Number(p1[0].total_count), Number(p2[0].total_count));
const beyond = await search({ limit: 10, offset: 100000 });
check("offset past the end returns no rows", beyond.length, 0);

console.log("\n== limit clamping ==");
const clamped = await search({ limit: 100000 });
checkTrue("limit is clamped to 100", clamped.length <= 100, `${clamped.length} rows`);
const zero = await search({ limit: 0 });
checkTrue("limit 0 becomes at least 1", zero.length >= 1, `${zero.length} rows`);
const neg = await search({ offset: -5 });
checkTrue("negative offset is treated as 0", neg.length > 0, `${neg.length} rows`);

console.log("\n== RLS: only published jobs are visible ==");
const { rows: drafts } = await client.query("select count(*)::int as n from public.jobs where status <> 'PUBLISHED'");
check("no non-published rows in the fixture", drafts[0].n, 0);
const { rows: visible } = await client.query(
  "select count(*)::int as n from public.jobs where status = 'PUBLISHED' and publication_end > now()"
);
check("published+unexpired rows in the fixture", visible[0].n, 193);

await client.end();
console.log(`\n${checks - failures}/${checks} checks passed`);
process.exit(failures === 0 ? 0 : 1);
