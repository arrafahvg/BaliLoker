import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { buildJobsImportPlan, importErrorBody } from "@/lib/admin/jobs-import";
import { JOB_XLSX_MAX_FILE_BYTES, parseJobsWorkbook } from "@/lib/admin/jobs-xlsx";

/**
 * POST /admin/jobs/import/preview — dry run for the XLSX import.
 *
 * Parses the uploaded workbook and validates every row through the exact same
 * `buildJobsImportPlan()` path the real import uses, then returns a per-row
 * preview (title / company / location / package / problems). Nothing is written
 * to the database, so the admin can cancel, fix the spreadsheet and re-upload —
 * or continue to import only the valid rows.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    await requireAdmin("jobs");
  } catch {
    return NextResponse.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_FORM" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, error: "FILE_REQUIRED" }, { status: 400 });
  }
  if (file.size > JOB_XLSX_MAX_FILE_BYTES) {
    return NextResponse.json({ ok: false, error: "FILE_TOO_LARGE" }, { status: 413 });
  }

  const parsed = parseJobsWorkbook(Buffer.from(await file.arrayBuffer()));
  if (parsed.error) return NextResponse.json(importErrorBody(parsed.error), { status: 400 });
  if (parsed.rows.length === 0) {
    return NextResponse.json({ ok: false, error: "NO_ROWS" }, { status: 400 });
  }

  const plan = await buildJobsImportPlan(parsed.rows, parsed.headers);
  return NextResponse.json({ ok: true, preview: plan.preview, fileName: file.name });
}
