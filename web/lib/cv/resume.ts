/**
 * CV Maker data model — the single source of truth for BOTH the on-screen
 * preview and the printed PDF (docs/BALI_KERJA_CV_MAKER_SPEC.md §3).
 *
 * Rules that keep this bug-free:
 *   * One structured object. No free-form layout, coordinates or drag-drop.
 *   * Every value is a plain string/number rendered as text — React escapes it,
 *     so there is no HTML-injection surface and no sanitiser is needed.
 *   * Employment/education periods are free-text ("Jan 2022 – Mar 2024") rather
 *     than parsed dates, which removes locale + timezone formatting bugs.
 *   * Parsing never throws: `parseCvData()` coerces anything unexpected back to
 *     a safe default, so one bad field can never break a saved document.
 */

export type CvLang = "id" | "en";
export type CvTemplateCode = "classic" | "modern" | "minimal";
export type CvSectionKey =
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "languages"
  | "certifications";
export type CvLanguageLevel = "basic" | "intermediate" | "fluent" | "native";
/** 0 = not specified, 1..5 = level dots shown only by templates that support it. */
export type CvSkillLevel = 0 | 1 | 2 | 3 | 4 | 5;

export type CvPhotoSize = "3x4" | "4x6" | "custom";
export const CV_PHOTO_SIZES: CvPhotoSize[] = ["3x4", "4x6", "custom"];

/**
 * Optional profile photo. Print dimensions are resolved to millimetres so the
 * layout is identical on screen and on paper; `custom` uses the width/height in
 * mm with the same clamps as the server.
 */
export interface CvPhoto {
  /** Public storage URL, or "" when no photo is set. */
  url: string;
  size: CvPhotoSize;
  widthMm: number;
  heightMm: number;
}

export interface CvBasics {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  city: string;
  website: string;
  summary: string;
  /** Optional profile photo — printed in the top-right of the header. */
  photo: CvPhoto;
}

export interface CvExperience {
  id: string;
  role: string;
  company: string;
  location: string;
  start: string;
  end: string;
  /** When true the document prints the "present" label instead of `end`. */
  current: boolean;
  bullets: string[];
}

export interface CvEducation {
  id: string;
  degree: string;
  school: string;
  location: string;
  start: string;
  end: string;
  notes: string;
}

export interface CvSkill {
  id: string;
  name: string;
  level: CvSkillLevel;
}

export interface CvLanguageItem {
  id: string;
  name: string;
  level: CvLanguageLevel;
}

export interface CvCertification {
  id: string;
  name: string;
  issuer: string;
  year: string;
}

export interface CvData {
  basics: CvBasics;
  experience: CvExperience[];
  education: CvEducation[];
  skills: CvSkill[];
  languages: CvLanguageItem[];
  certifications: CvCertification[];
  /** Print order of the optional sections (all keys, each exactly once). */
  sectionOrder: CvSectionKey[];
  template: CvTemplateCode;
  accent: string;
  /** Language of the GENERATED document (independent of the UI language). */
  lang: CvLang;
}

export const CV_SECTION_KEYS: CvSectionKey[] = [
  "summary",
  "experience",
  "education",
  "skills",
  "languages",
  "certifications",
];

export const CV_TEMPLATE_CODES: CvTemplateCode[] = ["classic", "modern", "minimal"];

export const CV_LANGUAGE_LEVELS: CvLanguageLevel[] = ["basic", "intermediate", "fluent", "native"];

/** Accent presets offered in the editor (any #rrggbb is still accepted). */
export const CV_ACCENT_PRESETS = [
  "#0f766e",
  "#1d4ed8",
  "#0f172a",
  "#b91c1c",
  "#b45309",
  "#7c3aed",
];

export const CV_DEFAULT_ACCENT = "#0f766e";
export const CV_DEFAULT_TEMPLATE: CvTemplateCode = "classic";

/**
 * Hard input limits. They are enforced server-side on every save so a document
 * can never grow into an abusive payload, and mirrored in the UI (maxLength) so
 * users are never silently truncated.
 */
export const CV_LIMITS = {
  fullName: 80,
  headline: 120,
  email: 120,
  phone: 30,
  city: 60,
  website: 160,
  summary: 1200,
  /** Photo URL (Supabase Storage public object URL). */
  photoUrl: 320,
  photoMinMm: 15,
  photoMaxWidthMm: 60,
  photoMaxHeightMm: 80,
  experience: 12,
  role: 80,
  company: 80,
  location: 60,
  period: 24,
  bulletsPerJob: 8,
  bullet: 240,
  education: 8,
  degree: 100,
  school: 100,
  notes: 240,
  skills: 20,
  skillName: 40,
  languages: 8,
  languageName: 40,
  certifications: 12,
  certName: 100,
  certIssuer: 100,
  certYear: 12,
  /** Serialised payload cap — rejects absurd documents before they hit the DB. */
  totalBytes: 24000,
} as const;
// ---------------------------------------------------------------------------
// Construction & parsing
// ---------------------------------------------------------------------------

/** Stable id for repeatable list rows. Works in the browser and on the server. */
export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

/**
 * Trims, collapses runs of spaces, strips control characters and hard-caps the
 * length. Runs on both client and server so what the user sees is what is saved.
 */
function clean(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim()
    .slice(0, max);
}

function cleanList(value: unknown, max: number): unknown[] {
  return Array.isArray(value) ? value.slice(0, max) : [];
}

export function isEmail(value: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
}

export function isHexColor(value: unknown): boolean {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

/**
 * Guarantees every section key appears exactly once (drops duplicates/unknowns,
 * appends anything missing) so a malformed order can never hide a section.
 */
export function normalizeSectionOrder(value: unknown): CvSectionKey[] {
  const seen: CvSectionKey[] = [];
  if (Array.isArray(value)) {
    for (const item of value) {
      const key = item as CvSectionKey;
      if (CV_SECTION_KEYS.includes(key) && !seen.includes(key)) seen.push(key);
    }
  }
  for (const key of CV_SECTION_KEYS) if (!seen.includes(key)) seen.push(key);
  return seen;
}

function clampSkillLevel(value: unknown): CvSkillLevel {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return (n > 5 ? 5 : n) as CvSkillLevel;
}

/**
 * Only our own public CV-photo objects are accepted, so a document can never
 * reference an arbitrary external image (privacy, hotlinking, slow PDFs).
 */
export function isCvPhotoUrl(value: string): boolean {
  return /^https:\/\/[a-z0-9.-]+\.supabase\.(co|in)\/storage\/v1\/object\/public\/cv_photos\//i.test(
    value,
  );
}

function clampMm(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

/** Resolved print size in millimetres (presets, else the clamped custom size). */
export function cvPhotoDimensions(photo: CvPhoto): { widthMm: number; heightMm: number } {
  if (photo.size === "3x4") return { widthMm: 30, heightMm: 40 };
  if (photo.size === "4x6") return { widthMm: 40, heightMm: 60 };
  return {
    widthMm: clampMm(photo.widthMm, CV_LIMITS.photoMinMm, CV_LIMITS.photoMaxWidthMm, 30),
    heightMm: clampMm(photo.heightMm, CV_LIMITS.photoMinMm, CV_LIMITS.photoMaxHeightMm, 40),
  };
}

function parseCvPhoto(value: unknown): CvPhoto {
  const raw = (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<
    string,
    unknown
  >;
  const url = clean(raw.url, CV_LIMITS.photoUrl);
  const size = String(raw.size ?? "3x4") as CvPhotoSize;
  return {
    url: isCvPhotoUrl(url) ? url : "",
    size: CV_PHOTO_SIZES.includes(size) ? size : "3x4",
    widthMm: clampMm(raw.widthMm, CV_LIMITS.photoMinMm, CV_LIMITS.photoMaxWidthMm, 30),
    heightMm: clampMm(raw.heightMm, CV_LIMITS.photoMinMm, CV_LIMITS.photoMaxHeightMm, 40),
  };
}

export function emptyCvData(lang: CvLang = "id"): CvData {
  return {
    basics: {
      fullName: "",
      headline: "",
      email: "",
      phone: "",
      city: "",
      website: "",
      summary: "",
      photo: { url: "", size: "3x4", widthMm: 30, heightMm: 40 },
    },
    experience: [],
    education: [],
    skills: [],
    languages: [],
    certifications: [],
    sectionOrder: [...CV_SECTION_KEYS],
    template: CV_DEFAULT_TEMPLATE,
    accent: CV_DEFAULT_ACCENT,
    lang,
  };
}

export interface CvValidationError {
  field: string;
  code: string;
}

/**
 * Coerces an untrusted payload into a valid `CvData`.
 *
 * Never throws. Structural problems are always repaired; `errors` is returned
 * only for failures the user must act on (`requireComplete`), which is enforced
 * when a document is prepared for export — drafts are allowed to be incomplete
 * so autosave can never block on a half-typed form.
 */
export function parseCvData(
  input: unknown,
  opts: { requireComplete?: boolean } = {},
): { data?: CvData; errors?: CvValidationError[] } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { errors: [{ field: "data", code: "CV_INVALID" }] };
  }
  const raw = input as Record<string, unknown>;
  const obj = (v: unknown): Record<string, unknown> =>
    v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const basicsRaw = obj(raw.basics);
  const str = (o: Record<string, unknown>, k: string, max: number) => clean(o[k], max);

  const data: CvData = {
    basics: {
      fullName: str(basicsRaw, "fullName", CV_LIMITS.fullName),
      headline: str(basicsRaw, "headline", CV_LIMITS.headline),
      email: str(basicsRaw, "email", CV_LIMITS.email),
      phone: str(basicsRaw, "phone", CV_LIMITS.phone),
      city: str(basicsRaw, "city", CV_LIMITS.city),
      website: str(basicsRaw, "website", CV_LIMITS.website),
      summary: str(basicsRaw, "summary", CV_LIMITS.summary),
      photo: parseCvPhoto(basicsRaw.photo),
    },
    experience: cleanList(raw.experience, CV_LIMITS.experience).map((item) => {
      const e = obj(item);
      return {
        id: clean(e.id, 64) || newId(),
        role: str(e, "role", CV_LIMITS.role),
        company: str(e, "company", CV_LIMITS.company),
        location: str(e, "location", CV_LIMITS.location),
        start: str(e, "start", CV_LIMITS.period),
        end: str(e, "end", CV_LIMITS.period),
        current: e.current === true,
        bullets: cleanList(e.bullets, CV_LIMITS.bulletsPerJob)
          .map((b) => clean(b, CV_LIMITS.bullet))
          .filter(Boolean),
      };
    }),
    education: cleanList(raw.education, CV_LIMITS.education).map((item) => {
      const e = obj(item);
      return {
        id: clean(e.id, 64) || newId(),
        degree: str(e, "degree", CV_LIMITS.degree),
        school: str(e, "school", CV_LIMITS.school),
        location: str(e, "location", CV_LIMITS.location),
        start: str(e, "start", CV_LIMITS.period),
        end: str(e, "end", CV_LIMITS.period),
        notes: str(e, "notes", CV_LIMITS.notes),
      };
    }),
    skills: cleanList(raw.skills, CV_LIMITS.skills).map((item) => {
      const e = obj(item);
      return {
        id: clean(e.id, 64) || newId(),
        name: str(e, "name", CV_LIMITS.skillName),
        level: clampSkillLevel(e.level),
      };
    }),
    languages: cleanList(raw.languages, CV_LIMITS.languages).map((item) => {
      const e = obj(item);
      const level = String(e.level ?? "intermediate") as CvLanguageLevel;
      return {
        id: clean(e.id, 64) || newId(),
        name: str(e, "name", CV_LIMITS.languageName),
        level: CV_LANGUAGE_LEVELS.includes(level) ? level : "intermediate",
      };
    }),
    certifications: cleanList(raw.certifications, CV_LIMITS.certifications).map((item) => {
      const e = obj(item);
      return {
        id: clean(e.id, 64) || newId(),
        name: str(e, "name", CV_LIMITS.certName),
        issuer: str(e, "issuer", CV_LIMITS.certIssuer),
        year: str(e, "year", CV_LIMITS.certYear),
      };
    }),
    sectionOrder: normalizeSectionOrder(raw.sectionOrder),
    template: CV_TEMPLATE_CODES.includes(raw.template as CvTemplateCode)
      ? (raw.template as CvTemplateCode)
      : CV_DEFAULT_TEMPLATE,
    accent: isHexColor(raw.accent) ? String(raw.accent).toLowerCase() : CV_DEFAULT_ACCENT,
    lang: raw.lang === "en" ? "en" : "id",
  };

  // Size guard runs AFTER normalisation, so the stored payload is always bounded.
  if (JSON.stringify(data).length > CV_LIMITS.totalBytes) {
    return { errors: [{ field: "data", code: "CV_TOO_LARGE" }] };
  }

  const errors: CvValidationError[] = [];
  if (opts.requireComplete) {
    if (data.basics.fullName.length < 2) errors.push({ field: "fullName", code: "CV_NAME_REQUIRED" });
    if (data.basics.email && !isEmail(data.basics.email)) errors.push({ field: "email", code: "CV_EMAIL_INVALID" });
    if (!data.basics.email && !data.basics.phone) errors.push({ field: "contact", code: "CV_CONTACT_REQUIRED" });
  }
  if (errors.length) return { errors };
  return { data };
}