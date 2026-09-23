import "server-only";
import { parseJobBody, resolveTaxonomies, type JobInput, type ValidationError } from "@/lib/job-validation";
import { getPackageByCode } from "@/lib/repositories/posting";
import type { JobPackage } from "@/types/database";
import { JOB_XLSX_MAX_IMPORT_ROWS, JOB_XLSX_REQUIRED_HEADERS, rowToJobBody, type JobXlsxRow } from "./jobs-xlsx";

/**
 * Shared planner for the /admin/jobs XLSX import.
 *
 * `buildJobsImportPlan()` runs every row through the SAME validation boundary as
 * /admin/jobs/new (parseJobBody + resolveTaxonomies + package lookup) and returns
 * BOTH a display-only preview (for the pre-import confirmation modal) and the
 * prepared rows (data + resolved taxonomies + package) the insert loop consumes.
 * One planner means the preview can never disagree with the import.
 *
 * Taxonomy/package lookups are cached per distinct combination, so a 200-row
 * workbook costs a handful of queries instead of 600+.
 */

export interface ImportPreviewRow {
  /** 1-based spreadsheet row (row 1 is the header). */
  row: number;
  title: string;
  company: string;
  location: string;
  category: string;
  type: string;
  packageCode: string;
  valid: boolean;
  errors: string[];
}

/** Taxonomy rows exactly as `resolveTaxonomies()` returns them. */
type Taxonomies = NonNullable<Awaited<ReturnType<typeof resolveTaxonomies>>["resolved"]>;

export interface JobsImportPreview {
  total: number;
  validCount: number;
  invalidCount: number;
  /** Header cells found in the first sheet (trimmed, blanks dropped). */
  headers: string[];
  /** Required columns that are missing/misnamed — every row will fail. */
  missingHeaders: string[];
  rows: ImportPreviewRow[];
}

export interface PreparedJobRow {
  row: number;
  valid: boolean;
  errors: string[];
  data?: JobInput;
  taxonomies?: Taxonomies;
  pkg?: JobPackage;
}

export interface JobsImportPlan {
  preview: JobsImportPreview;
  prepared: PreparedJobRow[];
}

const VALIDATION_MESSAGES: Record<string, string> = {
  "title:TITLE_LENGTH": "Title must be 3–120 characters.",
  "extraTitles:TITLE_LENGTH": "Additional roles must each be 3–120 characters (maximum 5).",
  "company:COMPANY_REQUIRED": "Company name is required (max 120 characters).",
  "description:DESCRIPTION_TOO_SHORT": "Description must be at least 30 characters.",
  "description:DESCRIPTION_TOO_LONG": "Description is too long (max 50,000 characters).",
  "salaryMin:SALARY_INVALID": "Minimum salary must be a number of 0 or more.",
  "salaryMax:SALARY_INVALID": "Maximum salary must be a number of 0 or more.",
  "salary:SALARY_RANGE": "Maximum salary must be greater than or equal to the minimum salary.",
  "apply:APPLY_METHOD_REQUIRED": "At least one apply method is required (WhatsApp, email or URL).",
  "applyUrl:APPLY_URL_INVALID": "Apply URL must start with http:// or https://.",
};

const TAXONOMY_MESSAGES: Record<string, string> = {
  category: "Unknown categorySlug — must match an active job category slug.",
  type: "Unknown job type — must match an active job type name (e.g. Full-time).",
  location: "Unknown regency — must match an active regency slug (e.g. badung).",
  area: "Area does not belong to the selected regency.",
};

/** Human-readable text for one parseJobBody validation error. */
export function describeJobValidationError(err: ValidationError): string {
  return VALIDATION_MESSAGES[`${err.field}:${err.code}`] ?? `${err.field} is invalid (${err.code}).`;
}

/** Human-readable text for one resolveTaxonomies failure. */
export function describeTaxonomyError(field: string): string {
  return TAXONOMY_MESSAGES[field] ?? `Invalid ${field}.`;
}

type TaxLookup = { ok: true; taxonomies: Taxonomies } | { ok: false; message: string };

export async function buildJobsImportPlan(rows: JobXlsxRow[], headers: string[] = []): Promise<JobsImportPlan> {
  const taxCache = new Map<string, TaxLookup>();
  const pkgCache = new Map<string, JobPackage | null>();
  const prepared: PreparedJobRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const errors: string[] = [];
    let data: JobInput | undefined;
    let taxonomies: Taxonomies | undefined;
    let pkg: JobPackage | undefined;

    const parsed = parseJobBody(rowToJobBody(row));
    if (parsed.errors) {
      errors.push(...parsed.errors.map(describeJobValidationError));
    } else {
      data = parsed.data!;

      const taxKey = [data.categorySlug, data.type, data.locationSlug, data.area].join("|");
      const cached = taxCache.get(taxKey);
      if (!cached) {
        const tax = await resolveTaxonomies(data);
        if (tax.error) {
          const message = describeTaxonomyError(tax.error.field);
          taxCache.set(taxKey, { ok: false, message });
          errors.push(message);
        } else {
          taxCache.set(taxKey, { ok: true, taxonomies: tax.resolved });
          taxonomies = tax.resolved;
        }
      } else if (cached.ok) {
        taxonomies = cached.taxonomies;
      } else {
        errors.push(cached.message);
      }

      const code = (data.packageCode ?? "").trim();
      if (!code) {
        errors.push("Missing packageCode (e.g. BASIC).");
      } else {
        if (!pkgCache.has(code)) pkgCache.set(code, (await getPackageByCode(code)) ?? null);
        const found = pkgCache.get(code) ?? null;
        if (found) pkg = found;
        else errors.push(`Unknown or inactive packageCode "${code}".`);
      }
    }

    prepared.push({
      row: i + 2, // header row is 1
      valid: errors.length === 0,
      errors,
      data,
      taxonomies,
      pkg,
    });
  }

  const preview: JobsImportPreview = {
    total: prepared.length,
    validCount: prepared.filter((p) => p.valid).length,
    invalidCount: prepared.filter((p) => !p.valid).length,
    headers,
    missingHeaders: headers.length ? JOB_XLSX_REQUIRED_HEADERS.filter((h) => !headers.includes(h)) : [],
    rows: prepared.map((p, i) => {
      const src = rows[i] ?? {};
      return {
        row: p.row,
        title: src.title || "(no title)",
        company: src.company || "(no company)",
        location: [src.area, src.regency].filter(Boolean).join(", ") || "(no regency)",
        category: src.categorySlug || "—",
        type: src.type || "—",
        packageCode: src.packageCode || "—",
        valid: p.valid,
        errors: p.errors,
      };
    }),
  };

  return { preview, prepared };
}

/**
 * Turn a parser error code ("TOO_MANY_ROWS:450") into the JSON body the admin UI
 * renders. Keeps the client free of hard-coded limits.
 */
export function importErrorBody(code: string): { ok: false; error: string; count?: number; limit?: number } {
  const [name, detail] = code.split(":");
  const parsed = detail ? Number(detail) : NaN;
  return {
    ok: false,
    error: name,
    count: Number.isFinite(parsed) ? parsed : undefined,
    limit: name === "TOO_MANY_ROWS" ? JOB_XLSX_MAX_IMPORT_ROWS : undefined,
  };
}
