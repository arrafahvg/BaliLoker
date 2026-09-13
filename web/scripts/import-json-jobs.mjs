/**
 * One-off importer: push a JSON job-post batch into Supabase as PUBLISHED.
 *
 * - Forces ALL jobs to the BASIC package (package_code = "BASIC"), ignoring any
 *   tier declared in the JSON, per instruction.
 * - Idempotent: keyed on the job's `slug`. If a job with that slug already
 *   exists, it is SKIPPED (never duplicated).
 * - Company rows are upserted by `name_normalized` so re-runs don't duplicate
 *   companies either.
 * - Poster contact on EVERY submission = arrafahvega@gmail.com / 6282114421125
 *   (overrides whatever is in the JSON, so ownership/contact is consistent).
 * - Apply methods (apply_whatsapp / apply_email / apply_url) are taken from the
 *   JSON and written verbatim; apply_web stays false.
 *
 * Env gate (same as seed-hhrma-jobs.mjs): this script defaults to STAGING and
 * REFUSES to write anywhere else unless ALLOW_PRODUCTION=1 is set.
 * See docs/SUPABASE_ENVIRONMENTS.md.
 *
 * Usage (staging):
 *   node web/scripts/import-json-jobs.mjs
 *
 * Usage (production, explicit):
 *   ALLOW_PRODUCTION=1 NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node web/scripts/import-json-jobs.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

// ---------------------------------------------------------------------------
// Env loading (web/.env.local) + staging-only guard
// ---------------------------------------------------------------------------
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const env = {};
const envPath = path.join(__dirname, "..", ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)="?(.*?)"?$/);
    if (m) env[m[1]] = m[2];
  }
}

const URL = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL || !KEY) {
  console.error("Missing SUPABASE env in web/.env.local (NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)");
  process.exit(1);
}

const STAGING_URL = "https://zkmlflyxgrvplvfqwvpp.supabase.co";
const PROD_URL = "https://gahusuyqowyruuxinbcl.supabase.co";
if (URL !== STAGING_URL && !env.ALLOW_PRODUCTION) {
  console.error(
    `REFUSING: importer defaults to STAGING (${STAGING_URL}). Target ${URL} is not staging. ` +
      `Set ALLOW_PRODUCTION=1 (and the production env vars) to explicitly write to PRODUCTION (${PROD_URL}).`
  );
  process.exit(1);
}

const sb = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

// Poster contact — applied to every job_submissions row, per instruction.
const USER_CONTACT_NAME = "BaliKerja";
const USER_EMAIL = "arrafahvega@gmail.com";
const USER_PHONE = "6282114421125";

// All jobs from this batch are BASIC (per instruction — ignore package_code in JSON).
const FORCE_PACKAGE_CODE = "BASIC";

// Map JSON category_slug values to the DB's job_categories slugs.
const CATEGORY_MAP = {
  "front-office": "hospitality-tourism",
  "kitchen-culinary": "restaurant-fnb",
  "spa-wellness": "healthcare",
  "executive-management": "hotel-villa",
  "digital-marketing": "sales",
  "engineering-maintenance": "engineering",
  "human-resources": "human-resources",
  "food-beverage": "restaurant-fnb",
  "sales-marketing": "sales",
};

// The JSON uses "Full Time" but the DB stores "Full-time".
const TYPE_MAP = { "Full Time": "Full-time", "Part Time": "Part-time", "Daily Worker": "Daily Worker" };

// Normalize area: JSON sometimes combines two areas (e.g. "Berawa, Canggu") —
// the DB stores them separately, so pick the first match.
function normalizeArea(area, locAreas) {
  if (!area) return "";
  if (locAreas.includes(area)) return area;
  if (area.includes(",")) {
    for (const part of area.split(",").map((a) => a.trim())) {
      if (locAreas.includes(part)) return part;
    }
  }
  return "";
}

// ---------------------------------------------------------------------------
// Helpers (mirrors lib/repositories/posting.ts + admin actions.ts)
// ---------------------------------------------------------------------------
function slugify(text) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60)
    .replace(/-$/, "");
}

async function uniqueSlug(base) {
  for (let i = 0; i < 5; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const { data } = await sb.from("jobs").select("id").eq("slug", candidate).maybeSingle();
    if (!data) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

function htmlPara(text) {
  if (!text) return "";
  return text
    .split(/\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${p}</p>`)
    .join("");
}

function moderationDates(durationDays, featuredDays) {
  const start = new Date();
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + durationDays);
  const featuredEnd = new Date(start);
  featuredEnd.setUTCDate(featuredEnd.getUTCDate() + featuredDays);
  return {
    publication_start: start.toISOString(),
    publication_end: end.toISOString(),
    featured_start: featuredDays > 0 ? start.toISOString() : null,
    featured_end: featuredDays > 0 ? featuredEnd.toISOString() : null,
  };
}

// ---------------------------------------------------------------------------
// Job batch (embedded from the submitted JSON) — all forced to BASIC.
// ---------------------------------------------------------------------------

// Job batch loaded from json-batch-data.json (single source of truth).
import { readFileSync } from "node:fs";
const _batchPath = path.join(__dirname, "json-batch-data.json");
const JOBS = JSON.parse(readFileSync(_batchPath, "utf8")).map((j) => ({
  ...j,
  package_code: FORCE_PACKAGE_CODE, // all basic, per instruction
}));

// ---------------------------------------------------------------------------
// Insert loop
// ---------------------------------------------------------------------------
async function main() {
  const { data: pkg, error: pkgErr } = await sb
    .from("job_packages")
    .select("id,code,price_idr,duration_days,featured_days")
    .eq("code", FORCE_PACKAGE_CODE)
    .eq("is_active", true)
    .single();
  if (pkgErr || !pkg) throw new Error("BASIC package not found: " + (pkgErr && pkgErr.message));
  const basicPkg = {
    id: pkg.id,
    code: pkg.code,
    duration_days: pkg.duration_days,
    featured_days: pkg.featured_days,
  };

  let created = 0, skipped = 0, failed = 0;

  for (const j of JOBS) {
    try {
      // Idempotent: skip if a job with this exact slug already exists.
      const { data: existing } = await sb.from("jobs").select("id").eq("slug", j.slug).maybeSingle();
      if (existing) {
        console.log("SKIP " + j.slug + " (already exists)");
        skipped++;
        continue;
      }

            const catSlug = CATEGORY_MAP[j.category_slug] || j.category_slug;
      const typeName = TYPE_MAP[j.type] || j.type;
      const [cat, typeRow, loc] = await Promise.all([
        sb.from("job_categories").select("id").eq("slug", catSlug).single().then((r) => r.data || null),
        sb.from("job_types").select("id").eq("name", typeName).single().then((r) => r.data || null),
        sb.from("job_locations").select("id,areas").eq("slug", j.regency).single().then((r) => r.data || null),
      ]);
            if (!cat || !typeRow || !loc)
        throw new Error(
          "taxonomy missing (cat=" + !!cat + ",type=" + !!typeRow + ",loc=" + !!loc + ")"
        );
      const area = normalizeArea(j.area, loc.areas);
      if (j.area && !area)
        throw new Error("area invalid for " + j.regency + ": " + j.area);

      const nameNormalized = j.company_name.trim().toLowerCase().replace(/\s+/g, " ");
      let companyId = null;
      const { data: cex } = await sb
        .from("companies")
        .select("id")
        .eq("name_normalized", nameNormalized)
        .maybeSingle();
      if (cex) {
        companyId = cex.id;
      } else {
        const { data: cnew } = await sb
          .from("companies")
          .insert({
            name: j.company_name.trim(),
            name_normalized: nameNormalized,
            description: j.company_description || null,
            website: j.company_website || null,
            instagram: j.company_instagram || null,
            contact_phone: null,
          })
          .select("id")
          .single();
        if (cnew) companyId = cnew.id;
      }
      if (!companyId) throw new Error("company create/resolve failed");

      const dates = moderationDates(basicPkg.duration_days, basicPkg.featured_days);

      const { data: job, error: jerr } = await sb
        .from("jobs")
        .insert({
          slug: j.slug,
          status: "PUBLISHED",
          title: j.title.trim(),
          category_id: cat.id,
          type_id: typeRow.id,
          description: j.description || "",
          responsibilities: j.responsibilities || [],
          requirements: j.requirements || [],
          benefits: j.benefits || [],
          skills: j.skills || [],
          languages: j.languages || [],
          salary_min: j.salary_min || null,
          salary_max: j.salary_max || null,
          salary_visible: j.salary_visible || false,
          experience: j.experience || null,
          education: j.education || null,
          positions: j.positions || 1,
          work_mode: j.work_mode || "onsite",
          deadline: j.deadline || null,
          location_id: loc.id,
                    area: area || "",
          apply_whatsapp: j.apply_whatsapp || null,
          apply_email: j.apply_email || null,
          apply_url: j.apply_url || null,
          apply_web: j.apply_web || false,
          company_id: companyId,
          company_name: j.company_name.trim(),
          package_id: basicPkg.id,
          reviewed_at: new Date().toISOString(),
          reviewed_by: null,
          rejection_reason: null,
          ...dates,
        })
        .select("id")
        .single();
      if (jerr || !job) throw new Error("job insert: " + (jerr && jerr.message));

      const { data: sub } = await sb
        .from("job_submissions")
        .insert({
          job_id: job.id,
          package_id: basicPkg.id,
          contact_name: USER_CONTACT_NAME,
          contact_email: USER_EMAIL,
          contact_phone: USER_PHONE,
          agree_terms: true,
        })
        .select("id")
        .single();
      if (sub) await sb.from("jobs").update({ submission_id: sub.id }).eq("id", job.id);

      await sb.from("audit_logs").insert({
        admin_id: null,
        action: "CREATE_JOB",
        entity: "job",
        entity_id: job.id,
        new_value: {
          status: "PUBLISHED",
          bypassed_payment: true,
          package: basicPkg.code,
          submission_contact: USER_EMAIL,
          apply_email: j.apply_email || null,
          apply_whatsapp: j.apply_whatsapp || null,
          apply_url: j.apply_url || null,
          source: "json-batch-import",
        },
      });

      console.log(
        "CREATED " +
          j.slug +
          "  [" +
          basicPkg.code +
          "]  company=" +
          j.company_name.trim() +
          "  apply=" +
          (j.apply_url || j.apply_email || j.apply_whatsapp || "(none)")
      );
      created++;
    } catch (e) {
      console.log("FAILED " + j.title + ": " + e.message);
      failed++;
    }
  }

  console.log("\nDONE created=" + created + " skipped=" + skipped + " failed=" + failed);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
