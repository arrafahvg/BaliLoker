import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import { generateUniqueSlug } from "@/lib/repositories/posting";
import { upsertCompany } from "@/lib/repositories/submission";
import { buildJobsImportPlan, importErrorBody } from "@/lib/admin/jobs-import";
import { JOB_XLSX_MAX_FILE_BYTES, parseJobsWorkbook } from "@/lib/admin/jobs-xlsx";
import { revalidatePath } from "next/cache";

/**
 * POST /admin/jobs/import — bulk create jobs from an uploaded .xlsx file.
 *
 * Body: FormData { file }. Each row goes through `buildJobsImportPlan()`, which
 * applies the SAME validation boundary as /admin/jobs/new
 * (parseJobBody + resolveTaxonomies + package lookup) — the identical plan the
 * pre-import preview at /admin/jobs/import/preview renders. Valid rows are
 * inserted as DRAFT (owner decision 2026-09-18: publish manually later, see
 * `publishDraftJob`) with one audit_logs row per job (CREATE_JOB,
 * via: "xlsx_import"). Partial success: valid rows are created, invalid rows are
 * reported with the same human-readable reasons the preview showed.
 */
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

  const parsed = parseJobsWorkbook(Buffer.from(await file.arrayBuffer()));
  if (parsed.error) return NextResponse.json(importErrorBody(parsed.error), { status: 400 });
  if (parsed.rows.length === 0) return NextResponse.json({ error: "NO_ROWS" }, { status: 400 });

  // Same planner the preview modal rendered — rows the admin saw as invalid are
  // skipped here with identical wording.
  const plan = await buildJobsImportPlan(parsed.rows, parsed.headers);

  let created = 0;
  const failed: { row: number; error: string }[] = [];

  for (const item of plan.prepared) {
    if (!item.valid || !item.data || !item.taxonomies || !item.pkg) {
      failed.push({ row: item.row, error: item.errors.join(" ") || "Invalid row." });
      continue;
    }
    try {
      const d = item.data;
      const tax = item.taxonomies;
      const pkg = item.pkg;
      const upsert = await upsertCompany({
        name: d.companyName,
        website: "",
        instagram: "",
        description: "",
        contactPhone: "",
      });
      if (!upsert.company) {
        const e = upsert.error;
        failed.push({
          row: item.row,
          error: `Could not create company "${d.companyName.trim()}" (${e?.code ?? "UNKNOWN"}): ${e?.message ?? "unknown error"}${e?.details ? ` — ${e.details}` : ""}`,
        });
        continue;
      }
      const company = upsert.company;
      const slug = await generateUniqueSlug(d.title, d.area);
      const { data: job, error: insertErr } = await supabaseAdmin
        .from("jobs")
        .insert({
          slug,
          status: "DRAFT",
          title: d.title.trim(),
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
          company_id: company.id,
          company_name: d.companyName.trim(),
          package_id: pkg.id,
        })
        .select("id")
        .single();
      if (insertErr || !job) {
        failed.push({
          row: item.row,
          error: `Job insert failed (${insertErr?.code ?? "UNKNOWN"}): ${insertErr?.message ?? "unknown error"}`,
        });
        continue;
      }
      await supabaseAdmin.from("audit_logs").insert({
        admin_id: admin.id,
        action: "CREATE_JOB",
        entity: "job",
        entity_id: job.id,
        new_value: { status: "DRAFT", via: "xlsx_import", package: pkg.code },
      });
      created += 1;
    } catch {
      failed.push({ row: item.row, error: "Unexpected error." });
    }
  }

  revalidatePath("/admin/jobs");
  return NextResponse.json({ ok: true, created, failed });
}
