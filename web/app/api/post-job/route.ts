import { NextResponse, type NextRequest } from "next/server";
import { headers } from "next/headers";
import { verifyTurnstile } from "@/lib/turnstile";
import { sanitizeRichText, validateRichText } from "@/lib/rich-text";
import { createJobSubmission } from "@/lib/repositories/submission";
import { parseExtraTitles, TITLE_MAX, TITLE_MIN } from "@/lib/job-titles";
import { getCategoriesBySlugs, getJobTypesByNames, getLocationsByNames } from "@/lib/repositories/posting";
import { detectRiskSignals, persistRiskFlags } from "@/lib/risk";
import { normalizePhone, isValidPhone } from "@/lib/phone";

/**
 * POST /api/post-job — employer submission (spec §10–13, §44, §55).
 * Creates company (dup-detected), job (PENDING_PAYMENT) and submission.
 * Payment is created separately by POST /api/payments/create.
 */

// Simple in-memory rate limit (§55): 5 submissions per IP per hour.
// Multi-instance deployments should move this to Supabase/Upstash.
const hits = new Map<string, { count: number; resetAt: number }>();
const MAX_PER_WINDOW = 5;
const WINDOW_MS = 60 * 60 * 1000;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const e = hits.get(ip);
  if (!e || e.resetAt < now) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  e.count += 1;
  return e.count > MAX_PER_WINDOW;
}

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: NextRequest) {
  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return bad("INVALID_JSON");
  }

  // --- Bot protection (§44) -------------------------------------------------
  const turnstileOk = await verifyTurnstile(body.turnstileToken as string | undefined, ip);
  if (!turnstileOk) return bad("TURNSTILE_FAILED", 403);

  if (rateLimited(ip)) return bad("RATE_LIMITED", 429);

  // --- Field validation (§10–12) --------------------------------------------
  const str = (k: string) => String(body[k] ?? "").trim();
  const title = str("title");
  const companyName = str("company");
  const description = str("description");
  const companyWebsite = str("companyWebsite");
  const companyLogoUrl = str("companyLogoUrl");
  if (companyLogoUrl && !/^https:\/\//.test(companyLogoUrl)) return bad("LOGO_URL_INVALID");
  // The poster must be an image we stored ourselves (bucket created by
  // migration 022) — arbitrary remote URLs are rejected so the public job page
  // can never be pointed at third-party content.
  const posterUrl = str("posterUrl");
  const posterPath = "/storage/v1/object/public/posters/";
  if (posterUrl && !(/^https:\/\//.test(posterUrl) && posterUrl.includes(posterPath))) {
    return bad("POSTER_URL_INVALID");
  }
  const categorySlug = str("categorySlug");
  const type = str("type");
  const typeIds: string[] = Array.isArray(body.typeIds)
    ? [...new Set(body.typeIds.map((x) => String(x).trim()).filter(Boolean))]
    : type ? [type] : [];
  const branchesRaw = body.branches;
  const parsedBranches: { regency: string; area: string }[] = Array.isArray(branchesRaw)
    ? branchesRaw
        .map((b) => {
          if (typeof b === "object" && b !== null) {
            const reg = String((b as Record<string, unknown>).regency ?? "").trim();
            const ar = String((b as Record<string, unknown>).area ?? "").trim();
            return { regency: reg, area: ar };
          }
          const reg = String(b ?? "").trim();
          return { regency: reg, area: "" };
        })
        .filter((b) => Boolean(b.regency))
        .slice(0, 5)
    : [];

  const rawLocationIds = Array.isArray(body.locationIds)
    ? (body.locationIds as unknown[]).map((x) => String(x).trim()).filter(Boolean)
    : str("regency") ? [str("regency")] : [];

  const branches = parsedBranches.length > 0
    ? parsedBranches
    : rawLocationIds.map((loc, i) => ({ regency: loc, area: i === 0 ? str("area") : "" }));

  const locationIds = branches.length > 0
    ? [...new Set(branches.map((b) => b.regency).filter(Boolean))]
    : [...new Set(rawLocationIds)];

  const locationSlug = branches[0]?.regency || str("regency");
  const area = branches[0]?.area || str("area");
  const packageCode = str("packageCode");
  const contactName = str("contactName");
  const contactEmail = str("contactEmail");
  const contactPhone = normalizePhone(str("contactPhone"));
  const workMode = ["onsite", "hybrid", "remote"].includes(str("workMode")) ? str("workMode") : "onsite";

  if (title.length < TITLE_MIN || title.length > TITLE_MAX) return bad("TITLE_LENGTH");
  // Optional additional roles for the SAME posting (migration 025) — all titles
  // are equal for seekers and each one is searchable.
  const extra = parseExtraTitles(body.extraTitles, title);
  if (extra.invalid) return bad("EXTRA_TITLE_INVALID");
  if (!companyName || companyName.length > 120) return bad("COMPANY_REQUIRED");
  const desc = validateRichText(sanitizeRichText(description), 30, 50000);
  if (!desc.ok) return bad(desc.code === "RICH_TEXT_TOO_SHORT" ? "DESCRIPTION_TOO_SHORT" : "DESCRIPTION_TOO_LONG");
  const descriptionHtml = desc.html;
  if (!contactName) return bad("CONTACT_NAME_REQUIRED");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contactEmail)) return bad("CONTACT_EMAIL_INVALID");
  if (!contactPhone) return bad("CONTACT_PHONE_REQUIRED");
  if (!isValidPhone(contactPhone)) return bad("CONTACT_PHONE_INVALID");
  if (body.agreeTerms !== true) return bad("TERMS_NOT_AGREED");
  if (!packageCode) return bad("PACKAGE_REQUIRED");

  const salaryMin = body.salaryMin ? Number(body.salaryMin) : null;
  const salaryMax = body.salaryMax ? Number(body.salaryMax) : null;
  if (salaryMin !== null && (!Number.isFinite(salaryMin) || salaryMin < 0)) return bad("SALARY_INVALID");
  if (salaryMax !== null && (!Number.isFinite(salaryMax) || salaryMax < 0)) return bad("SALARY_INVALID");
  if (salaryMin !== null && salaryMax !== null && salaryMax < salaryMin) return bad("SALARY_RANGE");

  // Application methods (§11) — at least one valid
  const applyWeb = body.applyWeb === true;
  const applyMethods: string[] = Array.isArray(body.applyMethods)
    ? [...new Set(body.applyMethods.map(String).filter(Boolean))]
    : [];
  const whatsapp = normalizePhone(str("applyWhatsapp"));
  const applyEmail = str("applyEmail");
  const applyUrl = str("applyUrl");
  const hasApply = Boolean(whatsapp) || Boolean(applyEmail) || Boolean(applyUrl) || applyWeb;
  if (!hasApply) return bad("APPLY_METHOD_REQUIRED");
  if (applyMethods.includes("wa") && !isValidPhone(whatsapp)) return bad("APPLY_WHATSAPP_INVALID");
  if (applyUrl && !/^https?:\/\//.test(applyUrl)) return bad("APPLY_URL_INVALID");

  const listSlugs = (value: unknown, fallback: string) => Array.isArray(value) ? [...new Set([...value.map((v) => String(v).trim()).filter(Boolean), fallback].filter(Boolean))] : [fallback];
  const categorySlugs = listSlugs(body.categorySlugs, categorySlug);
  if (categorySlugs.length > 5) return bad("CATEGORY_INVALID");

  const list = (k: string) =>
    Array.isArray(body[k])
      ? (body[k] as unknown[]).map((x) => String(x).trim()).filter(Boolean).slice(0, 20)
      : [];

  // --- Taxonomy resolution ---------------------------------------------------
  const [categories, jobTypes, locations] = await Promise.all([
    getCategoriesBySlugs(categorySlugs),
    getJobTypesByNames(typeIds),
    getLocationsByNames(locationIds),
  ]);
  const category = categories.find((item) => item.slug === categorySlug) ?? categories[0];
  if (!category || categories.length !== categorySlugs.length) return bad("CATEGORY_INVALID");
  const jobType = jobTypes.find((jt) => jt.name === type || jt.id === type);
  if (!jobType || jobTypes.length !== typeIds.length) return bad("TYPE_INVALID");
  const location = locations.find((loc) => loc.name === locationSlug || loc.slug === locationSlug || loc.id === locationSlug);
  if (!location || locations.length !== locationIds.length) return bad("LOCATION_INVALID");
  // Validate each branch's area belongs to that location
  for (const branch of branches) {
    if (branch.area) {
      const branchLoc = locations.find((l) => l.name === branch.regency || l.slug === branch.regency || l.id === branch.regency);
      if (branchLoc && !branchLoc.areas.includes(branch.area)) return bad("AREA_INVALID");
    }
  }

  // --- Persist ----------------------------------------------------------------
  try {
    const result = await createJobSubmission({
      title,
      description: descriptionHtml,
      responsibilities: list("responsibilities"),
      requirements: list("requirements"),
      benefits: list("benefits"),
      skills: list("skills"),
      languages: list("languages"),
      salaryMin,
      salaryMax,
      salaryVisible: body.salaryVisible !== false,
      experience: str("experience") || null,
      education: str("education") || null,
      positions: Math.min(Math.max(Number(body.positions) || 1, 1), 99),
      workMode,
      deadline: str("deadline") || null,
      categoryId: category.id,
      categorySlugs: categories.map((item) => item.slug),
      typeId: jobType.id,
      typeIds: jobTypes.map((jt) => jt.id),
      locationId: location.id,
      locationIds: locations.map((loc) => loc.id),
      locationBranches: branches,
      area,
      applyWhatsapp: whatsapp || null,
      applyEmail: applyEmail || null,
      applyUrl: applyUrl || null,
      applyWeb,
      companyName,
      companyWebsite,
      companyInstagram: str("companyInstagram"),
      companyDescription: str("companyDescription"),
      companyLogoUrl: companyLogoUrl || null,
      posterUrl: posterUrl || null,
      extraTitles: extra.titles,
      packageCode,
      contactName,
      contactEmail,
      contactPhone,
      agreeTerms: true,
    });

        // Auto-detect risk signals (§26) and persist warnings for admin review.
    const flags = detectRiskSignals({ title, salaryMin, salaryMax, contactEmail });
    if (flags.length) {
      try { await persistRiskFlags(result.jobId, flags); } catch { /* non-blocking */ }
    }

    return NextResponse.json({
      ok: true,
      jobId: result.jobId,
      submissionId: result.submissionId,
      managementToken: result.managementToken,
      amountIdr: result.amountIdr,
      packageCode: result.packageCode,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "UNKNOWN";
    return bad(message, 500);
  }
}
