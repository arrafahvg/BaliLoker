import "server-only";
import * as XLSX from "xlsx";

/**
 * Shared xlsx contract for /admin/jobs import + export (no DB access here —
 * routes/actions own the queries, this module is pure workbook mapping).
 *
 * Column contract maps 1:1 to JobInput (web/lib/job-validation.ts) so import
 * rules can never drift from /admin/jobs/new.
 */

export const JOB_XLSX_HEADERS = [
  "title",
  "extraTitles",
  "company",
  "description",
  "categorySlug",
  "type",
  "regency",
  "area",
  "packageCode",
  "salaryMin",
  "salaryMax",
  "salaryVisible",
  "experience",
  "education",
  "positions",
  "workMode",
  "deadline",
  "applyWhatsapp",
  "applyEmail",
  "applyUrl",
  "responsibilities",
  "requirements",
  "benefits",
  "skills",
  "languages",
] as const;

export type JobXlsxHeader = (typeof JOB_XLSX_HEADERS)[number];

/** Read-only columns appended on export (ignored on import). */
export const JOB_XLSX_EXPORT_ONLY_HEADERS = ["slug", "status", "publication_end"] as const;

/**
 * Columns a row cannot be imported without. The import preview uses this to
 * warn about a workbook whose header row is missing/misnamed BEFORE validating
 * rows — a missing column otherwise makes *every* row fail.
 */
export const JOB_XLSX_REQUIRED_HEADERS = [
  "title",
  "company",
  "description",
  "categorySlug",
  "type",
  "regency",
  "packageCode",
] as const;

/** Max rows accepted per import file (protects function timeout). */
export const JOB_XLSX_MAX_IMPORT_ROWS = 200;

/** Max upload size for an import file (5 MB). */
export const JOB_XLSX_MAX_FILE_BYTES = 5 * 1024 * 1024;

/** Max rows returned by the export route (same reason). */
export const JOB_XLSX_MAX_EXPORT_ROWS = 2000;

export type JobXlsxRow = Record<string, string>;

/** Split a ";" separated cell into a trimmed string array (max 20). */
export function splitListCell(cell: string): string[] {
  return cell
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 20);
}

/** Join a string array into a ";" separated cell. */
export function joinListCell(values: unknown): string {
  if (!Array.isArray(values)) return "";
  return values.map((x) => String(x).trim()).filter(Boolean).join("; ");
}

/** Normalise one raw worksheet row into a trimmed string map. */
export function normaliseXlsxRow(raw: Record<string, unknown>): JobXlsxRow {
  const out: JobXlsxRow = {};
  for (const h of JOB_XLSX_HEADERS) {
    const v = raw[h];
    out[h] = v === null || v === undefined ? "" : String(v).trim();
  }
  return out;
}

/**
 * Parse an uploaded .xlsx buffer into normalised rows.
 * `headers` is the raw first row, so callers can report missing/misnamed columns.
 */
export function parseJobsWorkbook(
  buffer: Buffer,
): { rows: JobXlsxRow[]; headers: string[]; error?: string } {
  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(buffer, { type: "buffer" });
  } catch {
    return { rows: [], headers: [], error: "INVALID_XLSX" };
  }
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return { rows: [], headers: [], error: "EMPTY_WORKBOOK" };
  const sheet = wb.Sheets[sheetName];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  if (raw.length > JOB_XLSX_MAX_IMPORT_ROWS) {
    return { rows: [], headers: [], error: `TOO_MANY_ROWS:${raw.length}` };
  }
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: true });
  const headers = (Array.isArray(matrix[0]) ? matrix[0] : [])
    .map((h) => String(h ?? "").trim())
    .filter(Boolean);
  return { rows: raw.map(normaliseXlsxRow), headers };
}

/**
 * Convert a normalised row into the JobInput-shaped body parseJobBody expects.
 * Multi-value cells use ";" separators; salaryVisible accepts TRUE/FALSE/1/0.
 */
export function rowToJobBody(row: JobXlsxRow): Record<string, unknown> {
  const num = (v: string): number | null => {
    if (!v) return null;
    const n = Number(String(v).replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : null;
  };
  const sv = row.salaryVisible.trim().toLowerCase();
  return {
    title: row.title,
    extraTitles: splitListCell(row.extraTitles),
    company: row.company,
    description: row.description,
    categorySlug: row.categorySlug,
    type: row.type,
    regency: row.regency,
    area: row.area,
    packageCode: row.packageCode,
    salaryMin: num(row.salaryMin),
    salaryMax: num(row.salaryMax),
    salaryVisible: sv === "" ? true : !["false", "0", "no", "tidak"].includes(sv),
    experience: row.experience || null,
    education: row.education || null,
    positions: row.positions ? Number(row.positions) || 1 : 1,
    workMode: row.workMode || "onsite",
    deadline: row.deadline || null,
    applyWhatsapp: row.applyWhatsapp || null,
    applyEmail: row.applyEmail || null,
    applyUrl: row.applyUrl || null,
    responsibilities: splitListCell(row.responsibilities),
    requirements: splitListCell(row.requirements),
    benefits: splitListCell(row.benefits),
    skills: splitListCell(row.skills),
    languages: splitListCell(row.languages),
  };
}
const EXAMPLE_ROW: JobXlsxRow = {
  title: "Contoh: Barista — Kafe Canggu",
  extraTitles: "Waitress; Kitchen Crew",
  company: "Kafe Contoh",
  description: "Deskripsi lowongan minimal 30 karakter terlihat…",
  categorySlug: "restaurant-fnb",
  type: "Full-time",
  regency: "badung",
  area: "Canggu",
  packageCode: "BASIC",
  salaryMin: "3000000",
  salaryMax: "4500000",
  salaryVisible: "TRUE",
  experience: "Min. 1 tahun",
  education: "SMA/SMK",
  positions: "2",
  workMode: "onsite",
  deadline: "2026-12-31",
  applyWhatsapp: "6281234567890",
  applyEmail: "hr@kafecontoh.id",
  applyUrl: "",
  responsibilities: "Menyeduh kopi; Menjaga kebersihan bar",
  requirements: "Pengalaman 1 tahun; Komunikatif",
  benefits: "Gaji pokok; Tip",
  skills: "Latte art; Kasir",
  languages: "Indonesia; Inggris",
};

export interface JobsTemplateReference {
  categories: string[];
  types: string[];
  locations: string[];
  packages: string[];
}

/** Build the downloadable template workbook (Jobs + Reference sheets). */
export function buildJobsTemplateWorkbook(ref: JobsTemplateReference): Buffer {
  const wb = XLSX.utils.book_new();
  const jobsSheet = XLSX.utils.json_to_sheet([EXAMPLE_ROW], { header: [...JOB_XLSX_HEADERS] });
  jobsSheet["!cols"] = [...JOB_XLSX_HEADERS].map((h) => ({ wch: h.length < 12 ? 18 : 28 }));
  XLSX.utils.book_append_sheet(wb, jobsSheet, "Jobs");
  const refRows = [
    { field: "categorySlug", allowed: ref.categories.join("; ") },
    { field: "type", allowed: ref.types.join("; ") },
    { field: "regency (+ area must belong to it)", allowed: ref.locations.join("; ") },
    { field: "packageCode", allowed: ref.packages.join("; ") },
    { field: "salaryVisible", allowed: "TRUE / FALSE" },
    { field: "workMode", allowed: "onsite / hybrid / remote" },
    { field: "deadline", allowed: "YYYY-MM-DD (empty = none)" },
    { field: "lists (responsibilities/requirements/benefits/skills/languages)", allowed: "semicolon-separated" },
    { field: "extraTitles", allowed: "additional roles for the same posting, semicolon-separated (optional, max 5 × 3–120 chars)" },
  ];
  const refSheet = XLSX.utils.json_to_sheet(refRows, { header: ["field", "allowed"] });
  refSheet["!cols"] = [{ wch: 52 }, { wch: 80 }];
  XLSX.utils.book_append_sheet(wb, refSheet, "Reference");
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

export interface JobExportRow {
  title: string;
  company: string;
  description: string;
  categorySlug: string;
  type: string;
  regency: string;
  area: string;
  packageCode: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryVisible: boolean;
  experience: string | null;
  education: string | null;
  positions: number;
  workMode: string;
  deadline: string | null;
  applyWhatsapp: string | null;
  applyEmail: string | null;
  applyUrl: string | null;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  skills: string[];
  languages: string[];
  /** Additional role titles (migration 025) — re-imported as `extraTitles`. */
  extraTitles: string[];
  slug: string;
  status: string;
  publication_end: string | null;
}

/** Build the export workbook from DB rows (import-compatible + read-only tail). */
export function buildJobsExportWorkbook(rows: JobExportRow[]): Buffer {
  const wb = XLSX.utils.book_new();
  const flat = rows.map((r) => ({
    title: r.title,
    extraTitles: joinListCell(r.extraTitles),
    company: r.company,
    description: r.description,
    categorySlug: r.categorySlug,
    type: r.type,
    regency: r.regency,
    area: r.area,
    packageCode: r.packageCode,
    salaryMin: r.salaryMin ?? "",
    salaryMax: r.salaryMax ?? "",
    salaryVisible: r.salaryVisible ? "TRUE" : "FALSE",
    experience: r.experience ?? "",
    education: r.education ?? "",
    positions: r.positions,
    workMode: r.workMode,
    deadline: r.deadline ?? "",
    applyWhatsapp: r.applyWhatsapp ?? "",
    applyEmail: r.applyEmail ?? "",
    applyUrl: r.applyUrl ?? "",
    responsibilities: joinListCell(r.responsibilities),
    requirements: joinListCell(r.requirements),
    benefits: joinListCell(r.benefits),
    skills: joinListCell(r.skills),
    languages: joinListCell(r.languages),
    slug: r.slug,
    status: r.status,
    publication_end: r.publication_end ?? "",
  }));
  const sheet = XLSX.utils.json_to_sheet(flat, { header: [...JOB_XLSX_HEADERS, ...JOB_XLSX_EXPORT_ONLY_HEADERS] });
  sheet["!cols"] = [...JOB_XLSX_HEADERS, ...JOB_XLSX_EXPORT_ONLY_HEADERS].map((h) => ({ wch: h.length < 12 ? 18 : 28 }));
  XLSX.utils.book_append_sheet(wb, sheet, "Jobs");
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}
