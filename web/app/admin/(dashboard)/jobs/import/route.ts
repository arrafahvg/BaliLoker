import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import { parseJobBody, resolveTaxonomies } from "@/lib/job-validation";
import { getPackageByCode, generateUniqueSlug } from "@/lib/repositories/posting";
import { upsertCompany } from "@/lib/repositories/submission";
import { JOB_XLSX_MAX_IMPORT_ROWS, parseJobsWorkbook, rowToJobBody } from "@/lib/admin/jobs-xlsx";
import { revalidatePath } from "next/cache";

/**
 * POST /admin/jobs/import — bulk create jobs from an uploaded .xlsx file.
 *
 * Body: FormData { file }. Each row goes through the SAME validation boundary
 * as /admin/jobs/new (parseJobBody + resolveTaxonomies), then inserts as
 * DRAFT (owner decision 2026-09-18: publish manually later) with one
 * audit_logs row per job (CREATE_JOB, via: "xlsx_import").
 * Partial success: valid rows are created, invalid rows are reported.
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
  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "FILE_TOO_LARGE" }, { status: 413 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const parsed = parseJobsWorkbook(buf);
  if (parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (parsed.rows.length === 0) return NextResponse.json({ error: "NO_ROWS" }, { status: 400 });
  if (parsed.rows.length > JOB_XLSX_MAX_IMPORT_ROWS) {
    return NextResponse.json({ error: `TOO_MANY_ROWS:${parsed.rows.length}` }, { status: 400 });
  }

  let created = 0;
  const failed: { row: number; error: string }[] = [];

  for (let i = 0; i < parsed.rows.length; i++) {
    const excelRow = i + 2; // 1-based + header row
    try {
      const body = rowToJobBody(parsed.rows[i]);
      const valid = parseJobBody(body);
      if (valid.errors) {
        failed.push({ row: excelRow, error: `Invalid: ${valid.errors.map((e) => e.field).join(", ")}` });
        continue;
      }
      const tax = await resolveTaxonomies(valid.data!);
      if (tax.error) {
        failed.push({ row: excelRow, error: `Invalid ${tax.error.field}.` });
        continue;
      }
      const d = valid.data!;
      const pkg = await getPackageByCode(d.packageCode ?? "");
      if (!pkg) {
        failed.push({ row: excelRow, error: "Unknown packageCode." });
        continue;
      }
      const company = await upsertCompany({
        name: d.companyName,
        website: "",
        instagram: "",
        description: "",
        contactPhone: "",
      });
      if (!company) {
        failed.push({ row: excelRow, error: "Could not create company." });
        continue;
      }
      const slug = await generateUniqueSlug(d.title, d.area);
      const { data: job, error: insertErr } = await supabaseAdmin
        .from("jobs")
        .insert({
          slug,
          status: "DRAFT",
          title: d.title.trim(),
          category_id: tax.resolved!.category.id,
          type_id: tax.resolved!.jobType.id,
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
          location_id: tax.resolved!.location.id,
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
        failed.push({ row: excelRow, error: "Insert failed." });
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
      failed.push({ row: excelRow, error: "Unexpected error." });
    }
  }

  revalidatePath("/admin/jobs");
  return NextResponse.json({ ok: true, created, failed });
}
