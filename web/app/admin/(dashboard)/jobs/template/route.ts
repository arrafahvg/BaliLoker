import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import { buildJobsTemplateWorkbook } from "@/lib/admin/jobs-xlsx";

/**
 * GET /admin/jobs/template — blank import template (.xlsx) with one example
 * row plus a Reference sheet listing live taxonomy/package codes.
 */
export async function GET(): Promise<NextResponse> {
  try {
    await requireAdmin("jobs");
  } catch {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const [catRes, typeRes, locRes, pkgRes] = await Promise.all([
    supabaseAdmin.from("job_categories").select("slug").eq("is_active", true).order("sort_order"),
    supabaseAdmin.from("job_types").select("name").eq("is_active", true).order("sort_order"),
    supabaseAdmin.from("job_locations").select("slug, areas").eq("is_active", true).order("sort_order"),
    supabaseAdmin.from("job_packages").select("code").eq("is_active", true).order("sort_order"),
  ]);

  const buf = buildJobsTemplateWorkbook({
    categories: (catRes.data ?? []).map((c) => String(c.slug)),
    types: (typeRes.data ?? []).map((t) => String(t.name)),
    locations: (locRes.data ?? []).map((l) => {
      const areas = Array.isArray(l.areas) ? ` (${l.areas.join(", ")})` : "";
      return `${l.slug}${areas}`;
    }),
    packages: (pkgRes.data ?? []).map((p) => String(p.code)),
  });

  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="jobs-import-template.xlsx"',
    },
  });
}
