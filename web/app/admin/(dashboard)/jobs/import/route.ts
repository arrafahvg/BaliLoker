import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import { slugify } from "@/lib/repositories/posting";
import { buildJobsImportPlan, importErrorBody } from "@/lib/admin/jobs-import";
import { JOB_XLSX_MAX_FILE_BYTES, parseJobsWorkbook } from "@/lib/admin/jobs-xlsx";
import { revalidatePath } from "next/cache";

/**
 * POST /admin/jobs/import — bulk create jobs from an uploaded .xlsx file.
 *
 * Body: FormData { file, rows? } where `rows` is an optional JSON array of
 * 1-based spreadsheet row numbers (row 1 = header) to import — the admin UI
 * sends only the rows the preview validated, in small chunks, because the app
 * runs on Cloudflare Workers where a single invocation has a hard subrequest
 * cap ("Too many subrequests by single Worker invocation"). Each row goes
 * through `buildJobsImportPlan()`, which applies the SAME validation boundary
 * as /admin/jobs/new (parseJobBody + resolveTaxonomies + package lookup) — the
 * identical plan the pre-import preview at /admin/jobs/import/preview renders.
 *
 * The write phase is BULKED to keep subrequests low: one `in()` lookup + one
 * bulk insert for companies, one `in()` slug-collision query, one bulk jobs
 * insert (per-row fallback only on bulk failure), one batched audit insert.
 * Valid rows are inserted as DRAFT (owner decision 2026-09-18: publish
 * manually later, see `publishDraftJob`). Partial success: valid rows are
 * created, invalid rows are reported with human-readable reasons.
 */

/** Max spreadsheet rows the server will process in one invocation. */
const MAX_ROWS_PER_REQUEST = 20;
interface JobInsertRow {
  slug: string;
  status: "DRAFT";
  title: string;
  /** Additional role titles for the same posting (migration 025). */
  extra_titles: string[];
  category_id: string;
  type_id: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  skills: string[];
  languages: string[];
  salary_min: number | null;
  salary_max: number | null;
  salary_visible: boolean;
  experience: string | null;
  education: string | null;
  positions: number;
  work_mode: string;
  deadline: string | null;
  location_id: string;
  area: string;
  apply_whatsapp: string | null;
  apply_email: string | null;
  apply_url: string | null;
  apply_web: boolean;
  company_id: string;
  company_name: string;
  package_id: string;
}

/** Resolve company ids for all distinct names in ≤2 subrequests. */
async function resolveCompanies(
  names: string[],
): Promise<{ ids: Map<string, string>; error: string | null }> {
  const ids = new Map<string, string>();
  const norm = (n: string) => n.trim().toLowerCase().replace(/\s+/g, " ");
  const normalizedNames = [...new Set(names.map(norm))].filter(Boolean);
  if (normalizedNames.length === 0) return { ids, error: null };

  // 1 subrequest: everything that already exists.
  const { data: existing, error: lookupErr } = await supabaseAdmin
    .from("companies")
    .select("id,name_normalized")
    .in("name_normalized", normalizedNames);
  if (lookupErr) return { ids, error: `company lookup failed (${lookupErr.code}): ${lookupErr.message}` };
  for (const c of existing ?? []) ids.set(c.name_normalized, c.id);

  const missing = normalizedNames.filter((n) => !ids.has(n));
  if (missing.length === 0) return { ids, error: null };

  // 1 subrequest: bulk-create the rest.
  const byNorm = new Map(names.map((n) => [norm(n), n]));
  const { data: created, error: insertErr } = await supabaseAdmin
    .from("companies")
    .insert(
      missing.map((n) => ({
        name: (byNorm.get(n) ?? n).trim(),
        name_normalized: n,
        description: "",
        website: null,
        instagram: null,
        contact_phone: null,
      })),
    )
    .select("id,name_normalized");
  if (insertErr) {
    // Fall back to per-name inserts so one bad name doesn't sink the batch.
    for (const n of missing) {
      const single = await supabaseAdmin
        .from("companies")
        .insert({
          name: (byNorm.get(n) ?? n).trim(),
          name_normalized: n,
          description: "",
          website: null,
          instagram: null,
          contact_phone: null,
        })
        .select("id,name_normalized")
        .single();
      if (single.data) ids.set(single.data.name_normalized, single.data.id);
    }
    if (ids.size === 0) {
      return { ids, error: `company insert failed (${insertErr.code}): ${insertErr.message}` };
    }
  } else {
    for (const c of created ?? []) ids.set(c.name_normalized, c.id);
  }
  return { ids, error: null };
}

/** Assign unique slugs with ONE collision query (plus in-batch dedupe). */
async function assignSlugs(items: { title: string; area: string }[]): Promise<string[]> {
  const bases = items.map((it) => slugify(`${it.title}-${it.area}`) || `lowongan-${Date.now()}`);
  // Check the base and its suffixed variants in a single in() query.
  const candidates = [...new Set(bases.flatMap((b) => [b, `${b}-2`, `${b}-3`, `${b}-4`, `${b}-5`]))];
  const { data: taken } = await supabaseAdmin.from("jobs").select("slug").in("slug", candidates);
  const takenSet = new Set((taken ?? []).map((t) => t.slug));
  const used = new Set<string>();
  return items.map((_, i) => {
    let slug = bases[i];
    for (let n = 2; n < 100 && (takenSet.has(slug) || used.has(slug)); n++) {
      slug = `${bases[i]}-${n}`;
    }
    if (takenSet.has(slug) || used.has(slug)) slug = `${bases[i]}-${Date.now().toString(36)}-${i}`;
    used.add(slug);
    return slug;
  });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let admin: { id: string };
  try {
    admin = await requireAdmin("jobs");
  } catch {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "INVALID_FORM" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "FILE_REQUIRED" }, { status: 400 });
  }
  if (file.size > JOB_XLSX_MAX_FILE_BYTES) {
    return NextResponse.json({ error: "FILE_TOO_LARGE" }, { status: 413 });
  }

  // Optional row filter (JSON array of 1-based spreadsheet row numbers).
  let rowFilter: Set<number> | null = null;
  const rawRows = form.get("rows");
  if (typeof rawRows === "string" && rawRows.trim()) {
    try {
      const arr: unknown = JSON.parse(rawRows);
      if (Array.isArray(arr)) {
        const nums = arr.map(Number).filter((n) => Number.isInteger(n) && n >= 2);
        if (nums.length === 0) return NextResponse.json({ error: "NO_ROWS" }, { status: 400 });
        rowFilter = new Set(nums.slice(0, MAX_ROWS_PER_REQUEST));
      }
    } catch {
      return NextResponse.json({ error: "INVALID_ROWS_PARAM" }, { status: 400 });
    }
  }

  const parsed = parseJobsWorkbook(Buffer.from(await file.arrayBuffer()));
  if (parsed.error) return NextResponse.json(importErrorBody(parsed.error), { status: 400 });
  if (parsed.rows.length === 0) return NextResponse.json({ error: "NO_ROWS" }, { status: 400 });

  // Same planner the preview modal rendered — rows the admin saw as invalid are
  // skipped here with identical wording. When the client chunks, only this
  // chunk's rows are planned (spreadsheet row N = parsed.rows[N - 2]).
  const selectedRows = rowFilter
    ? parsed.rows.filter((_, i) => rowFilter.has(i + 2))
    : parsed.rows;
  if (selectedRows.length === 0) return NextResponse.json({ error: "NO_ROWS" }, { status: 400 });
  const plan = await buildJobsImportPlan(selectedRows, parsed.headers);

  let created = 0;
  const failed: { row: number; error: string }[] = plan.prepared
    .filter((item) => !(item.valid && item.data && item.taxonomies && item.pkg))
    .map((item) => ({ row: item.row, error: item.errors.join(" ") || "Invalid row." }));
  const valid = plan.prepared.filter(
    (item): item is typeof item & {
      data: NonNullable<typeof item.data>;
      taxonomies: NonNullable<typeof item.taxonomies>;
      pkg: NonNullable<typeof item.pkg>;
    } => Boolean(item.valid && item.data && item.taxonomies && item.pkg),
  );

  if (valid.length > 0) {
    // --- companies: 1 lookup + 1 bulk insert (plus rare per-name fallback) ---
    const companies = await resolveCompanies(valid.map((v) => v.data.companyName));
    if (companies.error) {
      failed.push({ row: valid[0].row, error: companies.error });
      revalidatePath("/admin/jobs");
      return NextResponse.json({ ok: true, created: 0, failed });
    }

    // --- slugs: 1 collision query, uniqueness resolved in memory ---
    const slugs = await assignSlugs(valid.map((v) => ({ title: v.data.title, area: v.data.area })));

    // --- jobs: 1 bulk insert, per-row fallback only on bulk failure ---
    const rows: JobInsertRow[] = valid.map((item, i) => {
      const d = item.data;
      const tax = item.taxonomies;
      const pkg = item.pkg;
      return {
        slug: slugs[i],
        status: "DRAFT",
        title: d.title.trim(),
        extra_titles: d.extraTitles,
        category_id: tax.category.id,
        type_id: tax.jobType.id,
        description: d.description.trim(),
        responsibilities: d.responsibilities,
        requirements: d.requirements,
        benefits: d.benefits,
        skills: d.skills,
        languages: d.languages,
        salary_min: d.salaryMin,
        salary_max: d.salaryMax,
        salary_visible: d.salaryVisible,
        experience: d.experience,
        education: d.education,
        positions: d.positions,
        work_mode: d.workMode,
        deadline: d.deadline,
        location_id: tax.location.id,
        area: d.area,
        apply_whatsapp: d.applyWhatsapp,
        apply_email: d.applyEmail,
        apply_url: d.applyUrl,
        apply_web: false,
        company_id: companies.ids.get(d.companyName.trim().toLowerCase().replace(/\s+/g, " ")) ?? "",
        company_name: d.companyName.trim(),
        package_id: pkg.id,
      };
    });

    const inserted: { id: string; slug: string }[] = [];
    const bulk = await supabaseAdmin.from("jobs").insert(rows).select("id,slug");
    if (!bulk.error && bulk.data) {
      inserted.push(...bulk.data);
    } else {
      // One bad row must not sink the chunk — retry row by row to attribute
      // the failure precisely.
      for (let i = 0; i < rows.length; i++) {
        const single = await supabaseAdmin
          .from("jobs")
          .insert(rows[i])
          .select("id,slug")
          .single();
        if (single.data) inserted.push(single.data);
        else {
          failed.push({
            row: valid[i].row,
            error: `Job insert failed (${single.error?.code ?? "UNKNOWN"}): ${single.error?.message ?? "unknown error"}`,
          });
        }
      }
    }
    created = inserted.length;

    // --- audit: 1 batched insert ---
    if (inserted.length > 0) {
      await supabaseAdmin.from("audit_logs").insert(
        inserted.map((job, i) => ({
          admin_id: admin.id,
          action: "CREATE_JOB",
          entity: "job",
          entity_id: job.id,
          new_value: { status: "DRAFT", via: "xlsx_import", package: valid[i].pkg.code },
        })),
      );
    }
  }

  revalidatePath("/admin/jobs");
  return NextResponse.json({ ok: true, created, failed });
}
