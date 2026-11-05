import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import EditJobForm from "@/components/manage/edit-job-form";
import type { JobCategory, JobLocation, JobType } from "@/types/database";
export const metadata: Metadata = { title: "Edit job — BaliKerja", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export const revalidate = 0;

interface JobRow {
  id: string; slug: string; title: string; status: string; rejection_reason: string | null;
  management_token: string; publication_start: string | null; publication_end: string | null; created_at: string;
  description: string | null; responsibilities: string[] | null; requirements: string[] | null; benefits: string[] | null;
  skills: string[] | null; languages: string[] | null; salary_min: number | null; salary_max: number | null;
  salary_visible: boolean; experience: string | null; education: string | null; positions: number;
  work_mode: string; deadline: string | null; area: string | null; apply_whatsapp: string | null;
  apply_email: string | null; apply_url: string | null; apply_web: boolean; company_name: string | null;
  extra_titles: string[] | null; category_id: string; type_id: string; location_id: string;
  job_submissions?: Array<{ id: string; contact_name?: string; contact_email?: string; contact_phone?: string }> | null;
}

export default async function ManageJobEditPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data: job } = await supabaseAdmin.from("jobs").select(`id, slug, title, status, rejection_reason, management_token, publication_start, publication_end, created_at, description, responsibilities, requirements, benefits, skills, languages, salary_min, salary_max, salary_visible, experience, education, positions, work_mode, deadline, area, apply_whatsapp, apply_email, apply_url, apply_web, company_name, extra_titles, category_id, type_id, location_id, job_submissions!job_submissions_job_id_fkey(id, contact_name, contact_email, contact_phone)`).eq("management_token", token).maybeSingle();
  if (!job) notFound();
  const j = job as JobRow;
  if (j.status !== "PENDING_PAYMENT" && j.status !== "CHANGES_REQUESTED") {
    redirect(`/manage/job/${token}`);
  }
  const subs = Array.isArray(j.job_submissions) ? j.job_submissions : (j.job_submissions ? [j.job_submissions] : []);
  const submission = subs[0] ?? null;
  const [{ data: categories }, { data: types }, { data: locations }] = await Promise.all([
    supabaseAdmin.from("job_categories").select("id,slug,name").eq("is_active", true).order("sort_order"),
    supabaseAdmin.from("job_types").select("id,name").eq("is_active", true).order("sort_order"),
    supabaseAdmin.from("job_locations").select("id,slug,name,areas").eq("is_active", true).order("sort_order"),
  ]);
  const jobData = {
    id: j.id, slug: j.slug, title: j.title, status: j.status, extraTitles: (j.extra_titles ?? []) as string[],
    company: j.company_name ?? "", rejectionReason: j.rejection_reason, publicationStart: j.publication_start, publicationEnd: j.publication_end, createdAt: j.created_at,
    description: j.description ?? "", responsibilities: j.responsibilities ?? [], requirements: j.requirements ?? [], benefits: j.benefits ?? [], skills: j.skills ?? [], languages: j.languages ?? [],
    salaryMin: j.salary_min ?? "", salaryMax: j.salary_max ?? "", salaryVisible: j.salary_visible, experience: j.experience ?? "", education: j.education ?? "", positions: j.positions,
    workMode: j.work_mode, deadline: j.deadline ?? "", area: j.area ?? "", applyWhatsapp: j.apply_whatsapp ?? "", applyEmail: j.apply_email ?? "", applyUrl: j.apply_url ?? "",
    categoryId: j.category_id, typeId: j.type_id, locationId: j.location_id,
    contactName: submission?.contact_name ?? "", contactEmail: submission?.contact_email ?? "", contactPhone: submission?.contact_phone ?? "",
  };

  return (
    <div className="container-page py-8">
      <div className="mb-4">
        <Link href={`/manage/job/${token}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Back to job management
        </Link>
      </div>
      {j.status === "CHANGES_REQUESTED" && j.rejection_reason && (
        <div className="mb-6 rounded-2xl border border-orange-200 bg-orange-50 p-4">
          <h3 className="font-heading text-sm font-bold text-orange-800">Catatan Perubahan dari Admin:</h3>
          <p className="mt-1 text-sm text-orange-700">{j.rejection_reason}</p>
        </div>
      )}
      <EditJobForm token={token} job={jobData} categories={(categories ?? []) as JobCategory[]} types={(types ?? []) as JobType[]} locations={(locations ?? []) as JobLocation[]} />
    </div>
  );
}