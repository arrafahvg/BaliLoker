/* eslint-disable @typescript-eslint/no-require-imports */
// Loads the REAL published jobs from production into the local test database,
// so the search migration can be exercised against production content
// (correct titles, skills, categories, tiers) rather than synthetic rows.
//
// The rows are written to a JSON file by the caller and loaded here; this
// script only talks to the local PostgreSQL, never to production.
//
// Usage:
//   node scripts/seed-local-test-db.mjs <jobs.json>
import fs from "fs";
import { Client } from "pg";

const PGHOST = "localhost";
const PGUSER = "postgres";
const PGPASSWORD = "postgres";
const PGDATABASE = process.env.PGDATABASE || "balikerja_test";

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/seed-local-test-db.mjs <jobs.json>");
  process.exit(1);
}
const rows = JSON.parse(fs.readFileSync(file, "utf8"));

const client = new Client({ host: PGHOST, user: PGUSER, password: PGPASSWORD, database: PGDATABASE });
await client.connect();

// PRODUCTION'S VECTOR IS NOT WHAT THE REPO MIGRATIONS PRODUCE
// --------------------------------------------------------------
// The `search_vector` column in production was built from a SANITISED
// description (no HTML tags, no emoji): its lexemes are clean words
// ('dan', 'dengan', 'waitress', 'jerojawi@gmail.com'), whereas the
// expression in migrations 025/034 indexes the RAW description and yields
// markup fragments ('ebagai ', 'a*</', '📝').
//
// The search behaviour that visitors actually get is therefore production's
// vector, not the one the repo's expression produces. So the fixture copies
// production's real vectors across verbatim, and the local column becomes a
// plain tsvector (the RPC only READS it, so the column's provenance is
// irrelevant to what is being tested).
await client.query("alter table public.jobs drop column if exists search_vector");
await client.query("alter table public.jobs add column search_vector tsvector");
await client.query("create index if not exists idx_jobs_search on public.jobs using gin(search_vector)");

await client.query("truncate public.jobs cascade");

// The production rows reference production's taxonomy rows by id, and the
// scratch database has its own seeded ids. The exported payload carries the
// production slug for every id, so each reference can be re-pointed.
const { categories, locations, types, packages } = JSON.parse(
  fs.readFileSync(file.replace(/\.json$/, ".refs.json"), "utf8")
);
const catMap = new Map(categories.map((c) => [c.id, c.slug]));
const locMap = new Map(locations.map((l) => [l.id, l.slug]));
const typMap = new Map(types.map((t) => [t.id, t.name]));
const pkgMap = new Map(packages.map((p) => [p.id, p.code]));

async function localIdBy(table, column, value) {
  if (value === null || value === undefined) return null;
  const { rows } = await client.query(
    `select id from public.${table} where ${column} = $1`,
    [value]
  );
  return rows.length ? rows[0].id : null;
}

const cols = [
  "id", "slug", "status", "title", "category_id", "type_id", "description",
  "responsibilities", "requirements", "benefits", "skills", "languages",
  "salary_min", "salary_max", "salary_visible", "experience", "education",
  "positions", "work_mode", "deadline", "location_id", "area", "apply_whatsapp",
  "apply_email", "apply_url", "apply_web", "company_id", "company_name",
  "company_logo_url", "package_id", "publication_start", "publication_end",
  "featured_start", "featured_end", "extra_titles", "category_slugs",
  "view_count", "created_at", "updated_at",
];

let inserted = 0;
const failures = [];
for (const r of rows) {
  // Re-point the taxonomy references at the scratch database's own rows.
  const catSlug = catMap.get(r.category_id) ?? null;
  const locSlug = locMap.get(r.location_id) ?? null;
  const typeName = typMap.get(r.type_id) ?? null;
  const pkgCode = pkgMap.get(r.package_id) ?? null;

  const categoryId = catSlug ? await localIdBy("job_categories", "slug", catSlug) : null;
  const locationId = locSlug ? await localIdBy("job_locations", "slug", locSlug) : null;
  const typeId = typeName ? await localIdBy("job_types", "name", typeName) : null;
  const packageId = pkgCode ? await localIdBy("job_packages", "code", pkgCode) : null;
  // Companies are a separate table that the seed does not populate. The rows
  // carry the company name, so the company is created here and referenced.
  let companyId = null;
  if (r.company_id) {
    const { rows: existing } = await client.query(
      "select id from public.companies where name_normalized = lower($1)",
      [r.company_name]
    );
    if (existing.length) {
      companyId = existing[0].id;
    } else {
      // The duplicate-detection index is on (name_normalized, contact_phone),
      // so the same ON CONFLICT target has to name the same expression list.
      const { rows: created } = await client.query(
        `insert into public.companies (name, name_normalized)
         values ($1, lower($1))
         on conflict (name_normalized, (coalesce(contact_phone, '')))
         do update set name = excluded.name
         returning id`,
        [r.company_name]
      );
      companyId = created[0].id;
    }
  }

  const values = cols.map((c) => {
    if (c === "category_id") return categoryId;
    if (c === "location_id") return locationId;
    if (c === "type_id") return typeId;
    if (c === "package_id") return packageId;
    if (c === "company_id") return companyId;
    const v = r[c];
    if (v === undefined || v === null) return null;
    if (typeof v === "boolean") return v;
    if (typeof v === "number") return v;
    if (Array.isArray(v)) return "{" + v.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(",") + "}";
    return v;
  });
  const placeholders = cols.map((_, i) => "$" + (i + 1)).join(",");
  try {
    await client.query(
      `insert into public.jobs (${cols.join(",")}) values (${placeholders})`,
      values
    );
    // Production's own vector, copied verbatim so the fixture reproduces the
    // search behaviour visitors get.
    if (r.search_vector) {
      await client.query("update public.jobs set search_vector = $1 where id = $2", [
        r.search_vector,
        r.id,
      ]);
    }
    inserted++;
  } catch (e) {
    failures.push(r.slug + ": " + e.message);
  }
}
if (failures.length) console.error(failures.slice(0, 5).join("\n"));

const { rows: cnt } = await client.query("select count(*)::int as n from public.jobs");
console.log(`inserted ${inserted}/${rows.length} rows; jobs in ${PGDATABASE}: ${cnt[0].n}`);
await client.end();
