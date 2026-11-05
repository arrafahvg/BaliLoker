import type { Metadata } from "next";
import AdminView from "@/components/admin/admin-view";
import AdminDashboardLayout from "./admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { can, getAdmin } from "@/lib/admin-auth";
import type { JobBranch } from "@/types";

export const metadata: Metadata = {
  title: "Admin — BaliKerja",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  // The moderation card shows the WHOLE listing (spec, apply methods and every
  // text section) so the moderator reviews exactly what a seeker will see —
  // see §29. The columns below are the ones the public job page renders.
  const { data, error } = await supabaseAdmin
    .from("jobs")
    .select("id, slug, title, extra_titles, company_name, company_logo_url, poster_url, description, responsibilities, requirements, benefits, skills, languages, salary_min, salary_max, salary_visible, experience, education, positions, work_mode, deadline, area, type_ids, location_id, location_ids, location_branches, apply_whatsapp, apply_email, apply_url, apply_web, job_categories(slug, name), job_types(name), job_locations(slug, name), job_packages(code, tier), job_submissions!job_submissions_job_id_fkey(contact_name, contact_email, contact_phone, payments(paid_at, status, amount_idr))")
    .eq("status", "PENDING_REVIEW")
    .order("updated_at", { ascending: true });
  if (error) throw new Error("MODERATION_QUEUE_FAILED: " + error.message);

  const pendingJobsData = data ?? [];
  const typeIds = [...new Set(pendingJobsData.flatMap((job) => Array.isArray(job.type_ids) ? job.type_ids as string[] : []))];
  const locationIds = [...new Set(pendingJobsData.flatMap((job) => Array.isArray(job.location_ids) ? job.location_ids as string[] : []))];
  const [typesResult, locationsResult] = await Promise.all([
    typeIds.length
      ? supabaseAdmin.from("job_types").select("id, name").in("id", typeIds)
      : Promise.resolve({ data: [], error: null }),
    locationIds.length
      ? supabaseAdmin.from("job_locations").select("id, name").in("id", locationIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (typesResult.error) throw new Error("MODERATION_JOB_TYPES_FAILED: " + typesResult.error.message);
  if (locationsResult.error) throw new Error("MODERATION_JOB_LOCATIONS_FAILED: " + locationsResult.error.message);
  const typeNamesById = new Map((typesResult.data ?? []).map((type) => [type.id, type.name]));
  const locationNamesById = new Map((locationsResult.data ?? []).map((location) => [location.id, location.name]));

  // Fetch all open risk_flags for the pending jobs in one query
  const jobIds = pendingJobsData.map((j) => j.id);
  const { data: allFlags } = await supabaseAdmin
    .from("risk_flags")
    .select("job_id, flag, severity, detail, auto_detected")
    .in("job_id", jobIds)
    .eq("resolved", false);
  const flagsByJob: Record<string, { flag: string; severity: "LOW" | "MEDIUM" | "HIGH"; detail: string; auto_detected: boolean }[]> = {};
  if (allFlags) {
    for (const f of allFlags) {
      if (!flagsByJob[f.job_id]) flagsByJob[f.job_id] = [];
      flagsByJob[f.job_id].push({ flag: f.flag, severity: f.severity as "LOW" | "MEDIUM" | "HIGH", detail: f.detail ?? "", auto_detected: f.auto_detected });
    }
  }

  const pendingJobs = pendingJobsData.map((job) => {
    const category = Array.isArray(job.job_categories) ? job.job_categories[0] : job.job_categories;
    const location = Array.isArray(job.job_locations) ? job.job_locations[0] : job.job_locations;
    const jobType = Array.isArray(job.job_types) ? job.job_types[0] : job.job_types;
    const pkg = Array.isArray(job.job_packages) ? job.job_packages[0] : job.job_packages;
    const submission = Array.isArray(job.job_submissions) ? job.job_submissions[0] : job.job_submissions;
    const payments = submission && Array.isArray(submission.payments) ? submission.payments : [];
    const payment = payments.find((item) => item.status === "PAID");
    const riskFlags = flagsByJob[job.id] ?? [];
    const resolvedTypeNames = (Array.isArray(job.type_ids) ? job.type_ids as string[] : [])
      .map((id) => typeNamesById.get(id))
      .filter((name): name is string => Boolean(name));
    const typeNames = resolvedTypeNames.length ? resolvedTypeNames : jobType?.name ? [jobType.name] : [];
    const branches = Array.isArray(job.location_branches) ? job.location_branches as JobBranch[] : [];
    const branchNames = branches
      .map((branch) => (branch.area ? `${branch.area}, ${branch.regency}` : branch.regency))
      .filter(Boolean);
    const resolvedLocationNames = (Array.isArray(job.location_ids) ? job.location_ids as string[] : [])
      .map((id) => locationNamesById.get(id))
      .filter((name): name is string => Boolean(name));
    const locationNames = branchNames.length
      ? branchNames
      : resolvedLocationNames.length
        ? resolvedLocationNames.map((name) => name === location?.name && job.area ? `${job.area}, ${name}` : name)
        : [location?.name ? [job.area, location.name].filter(Boolean).join(", ") : ""].filter(Boolean);
    const isHighRisk =
      (job.salary_min != null && job.salary_min > 100000000) ||
      (job.salary_max != null && job.salary_max > 100000000) ||
      riskFlags.some((f) => f.severity === "HIGH");
    return {
      id: job.id, title: job.title, company: job.company_name, category: category?.name ?? "Uncategorized",
      location: locationNames.join(" • "),
      packageName: pkg?.code ?? "Unknown",
      paidAt: payment?.paid_at ?? null,
      paidAmount: payment?.amount_idr ?? null,
      contactName: submission?.contact_name ?? "",
      contactEmail: submission?.contact_email ?? "",
      contactPhone: submission?.contact_phone ?? "",
      description: job.description ?? "",
      riskFlags,
      isHighRisk,
      /* The rest of the listing — everything the public job page shows. The
         moderation card renders it so the moderator approves what a seeker
         will actually read, not just a summary. */
      slug: job.slug,
      type: typeNames.join(" • "),
      logo: job.company_logo_url ?? "",
      posterUrl: job.poster_url ?? "",
      salaryMin: job.salary_min ?? null,
      salaryMax: job.salary_max ?? null,
      salaryVisible: job.salary_visible !== false,
      experience: job.experience ?? "",
      education: job.education ?? "",
      positions: Number(job.positions ?? 1) || 1,
      workMode: job.work_mode ?? "onsite",
      deadline: job.deadline ?? "",
      responsibilities: job.responsibilities ?? [],
      requirements: job.requirements ?? [],
      benefits: job.benefits ?? [],
      skills: job.skills ?? [],
      languages: job.languages ?? [],
      applyWhatsapp: job.apply_whatsapp ?? "",
      applyEmail: job.apply_email ?? "",
      applyUrl: job.apply_url ?? "",
      applyWeb: job.apply_web === true,
    };
  });

  // Editing a job needs the "jobs" capability; a MODERATOR may review and
  // approve but must not open the full edit form. The moderation card hides
  // the "Review & edit details" link for those admins.
  const admin = await getAdmin();
  const canEditJobDetails = admin ? can(admin.role, "jobs") : false;

  return (
    <AdminDashboardLayout>
      <AdminView pendingJobs={pendingJobs} canEditJobDetails={canEditJobDetails} />
    </AdminDashboardLayout>
  );
}
