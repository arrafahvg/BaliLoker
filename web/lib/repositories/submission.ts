import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getPackageByCode, generateUniqueSlug } from "@/lib/repositories/posting";
import { resolvePackagePricing } from "@/lib/package-promo";
import type { JobBranch } from "@/types/database";

/**
 * Writes for the employer submission journey (spec §10–14, §56):
 * company upsert with duplicate detection, job creation (DRAFT →
 * PENDING_PAYMENT), submission record + management token.
 */

// ---------------------------------------------------------------------------
// Companies (§56 duplicate detection)
// ---------------------------------------------------------------------------

export type CompanyUpsertError =
  | { kind: "lookup" | "insert"; code: string; message: string; details?: string | null };

export async function upsertCompany(input: {
  name: string;
  website: string;
  instagram: string;
  description: string;
  contactPhone: string;
}): Promise<{ company: { id: string } | null; error: CompanyUpsertError | null }> {
  const nameNormalized = input.name.trim().toLowerCase().replace(/\s+/g, " ");

  // Use a plain list (not .maybeSingle()): the dup index is
  // (name_normalized, coalesce(contact_phone,'')), so several rows may share a
  // name_normalized with different phones — maybeSingle would error on that
  // multi-match and a swallowed error here previously looked like "not found".
  const { data: matches, error: lookupError } = await supabaseAdmin
    .from("companies")
    .select("id")
    .eq("name_normalized", nameNormalized)
    .limit(1);
  if (lookupError) {
    return {
      company: null,
      error: { kind: "lookup", code: lookupError.code ?? "UNKNOWN", message: lookupError.message },
    };
  }
  if (matches && matches.length > 0) return { company: matches[0], error: null };

  const { data: created, error } = await supabaseAdmin
    .from("companies")
    .insert({
      name: input.name.trim(),
      name_normalized: nameNormalized,
      description: input.description || "",
      website: input.website || null,
      instagram: input.instagram || null,
      contact_phone: input.contactPhone || null,
    })
    .select("id")
    .single();
  if (!error && created) return { company: created, error: null };

  // Duplicate lost the race or was hidden by a normalization edge case —
  // re-lookup once and reuse the existing company instead of failing the row.
  if (error && error.code === "23505") {
    const retry = await supabaseAdmin
      .from("companies")
      .select("id")
      .eq("name_normalized", nameNormalized)
      .limit(1);
    if (!retry.error && retry.data && retry.data.length > 0) {
      return { company: retry.data[0], error: null };
    }
  }
  console.error("[upsertCompany] insert failed:", {
    name: input.name,
    code: error?.code,
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
  });
  return {
    company: null,
    error: {
      kind: "insert",
      code: error?.code ?? "UNKNOWN",
      message: error?.message ?? "Unknown database error",
      details: error?.details ?? null,
    },
  };
}

// ---------------------------------------------------------------------------
// Submission creation
// ---------------------------------------------------------------------------

export interface CreateSubmissionInput {
  title: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  skills: string[];
  languages: string[];
  salaryMin: number | null;
  salaryMax: number | null;
  salaryVisible: boolean;
  experience: string | null;
  education: string | null;
  positions: number;
  workMode: string;
  deadline: string | null;
  categoryId: string;
  categorySlugs: string[];
  typeId: string;
  /** All selected job type ids (max 4); `typeId` is the primary/first one. */
  typeIds: string[];
  locationId: string;
  /** All selected branch location ids (max 5); `locationId` is the primary/first one. */
  locationIds: string[];
  /** Detailed branches with area per location (max 5). */
  locationBranches?: JobBranch[];
  area: string;
  applyWhatsapp: string | null;
  applyEmail: string | null;
  applyUrl: string | null;
  applyWeb: boolean;
  companyName: string;
  companyWebsite: string;
  companyInstagram: string;
  companyDescription: string;
  companyLogoUrl?: string | null;
  /** Optional employer-uploaded poster image (migration 022). */
  posterUrl?: string | null;
  /** Additional role titles for the same posting (migration 025). */
  extraTitles?: string[];
  packageCode: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  agreeTerms: boolean;
}

export interface CreateSubmissionResult {
  jobId: string;
  submissionId: string;
  managementToken: string;
  amountIdr: number;
  packageCode: string;
}

export async function createJobSubmission(
  input: CreateSubmissionInput,
): Promise<CreateSubmissionResult> {
  const pkg = await getPackageByCode(input.packageCode);
  if (!pkg) throw new Error("INVALID_PACKAGE");

  const upsert = await upsertCompany({
    name: input.companyName,
    website: input.companyWebsite,
    instagram: input.companyInstagram,
    description: input.companyDescription,
    contactPhone: input.contactPhone,
  });
  if (!upsert.company) {
    console.error("[createJobSubmission] company upsert failed:", upsert.error);
    throw new Error(
      `COMPANY_CREATE_FAILED:${upsert.error?.code ?? "UNKNOWN"}:${upsert.error?.message ?? "unknown"}`,
    );
  }
  const company = upsert.company;

  const slug = await generateUniqueSlug(input.title, input.area);

  const { data: job, error: jobError } = await supabaseAdmin
    .from("jobs")
    .insert({
      slug,
      status: "PENDING_PAYMENT",
      title: input.title.trim(),
      category_id: input.categoryId,
      category_slugs: input.categorySlugs,
      type_id: input.typeId,
      type_ids: input.typeIds,
      description: input.description.trim(),
      responsibilities: input.responsibilities,
      requirements: input.requirements,
      benefits: input.benefits,
      skills: input.skills,
      languages: input.languages,
      salary_min: input.salaryMin,
      salary_max: input.salaryMax,
      salary_visible: input.salaryVisible,
      experience: input.experience,
      education: input.education,
      positions: input.positions,
      work_mode: input.workMode,
      deadline: input.deadline,
      location_id: input.locationId,
      location_ids: input.locationIds,
      location_branches: input.locationBranches ?? [],
      area: input.area,
      apply_whatsapp: input.applyWhatsapp,
      apply_email: input.applyEmail,
      apply_url: input.applyUrl,
      apply_web: input.applyWeb,
      company_id: company.id,
      company_name: input.companyName.trim(),
      company_logo_url: input.companyLogoUrl ?? null,
      poster_url: input.posterUrl ?? null,
      extra_titles: input.extraTitles ?? [],
      package_id: pkg.id,
    })
    .select("id,management_token")
    .single();
  if (jobError || !job) throw new Error(`JOB_CREATE_FAILED: ${jobError?.message}`);

  const { data: submission, error: subError } = await supabaseAdmin
    .from("job_submissions")
    .insert({
      job_id: job.id,
      package_id: pkg.id,
      contact_name: input.contactName.trim(),
      contact_email: input.contactEmail.trim().toLowerCase(),
      contact_phone: input.contactPhone.trim(),
      agree_terms: input.agreeTerms,
    })
    .select("id")
    .single();
  if (subError || !submission) throw new Error(`SUBMISSION_CREATE_FAILED: ${subError?.message}`);

  const { error: linkError } = await supabaseAdmin
    .from("jobs").update({ submission_id: submission.id }).eq("id", job.id);
  if (linkError) throw new Error(`JOB_LINK_FAILED: ${linkError.message}`);

  // NOTE: the job management-link email is intentionally NOT sent here. It is
  // emailed immediately after payment settles (PAYMENT_PAID webhook → §37) so
  // the link only reaches a paying employer. See webhook.ts applyWebhook().

  return {
    jobId: job.id,
    submissionId: submission.id,
    managementToken: job.management_token,
    // Promo-aware: when the package has an active discount the employer is
    // charged the discounted price (same source of truth as the payment flow).
    amountIdr: resolvePackagePricing(pkg.price_idr, pkg.promo_price_idr, pkg.promo_percent).finalPrice,
    packageCode: pkg.code,
  };
}
