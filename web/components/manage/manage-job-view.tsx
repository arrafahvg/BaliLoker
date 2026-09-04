import { supabaseAdmin } from "@/lib/supabase/admin";
import { getActivePackages } from "@/lib/repositories/posting";
import type { JobCategory, JobLocation, JobType, JobPackage } from "@/types/database";
import PageHeader from "@/components/layout/page-header";
import EditJobForm from "./edit-job-form";

interface Submission {
  id: string; contact_name?: string; contact_email?: string; contact_phone?: string;
  payments?: { status: string; external_id: string; amount_idr: number }[];
}
interface JobRow {
  id: string; slug: string; title: string; status: string; rejection_reason: string | null;
  management_token: string; publication_start: string | null; publication_end: string | null;
  created_at: string; description: string | null; responsibilities: string[] | null;
  requirements: string[] | null; benefits: string[] | null; skills: string[] | null;
  languages: string[] | null; salary_min: number | null; salary_max: number | null;
  salary_visible: boolean; experience: string | null; education: string | null;
  positions: number; work_mode: string; deadline: string | null; area: string | null;
  apply_whatsapp: string | null; apply_email: string | null; apply_url: string | null;
  category_id: string; type_id: string; location_id: string;
  job_submissions: Submission[] | Submission | null;
}

interface ManageJobPageProps { token: string; }

export default async function ManageJobView({ token }: ManageJobPageProps) {
  const { data: job } = await supabaseAdmin
    .from("jobs")
    .select(`
      id, slug, title, status, rejection_reason, management_token,
      publication_start, publication_end, created_at,
      description, responsibilities, requirements, benefits, skills, languages,
      salary_min, salary_max, salary_visible, experience, education, positions,
      work_mode, deadline, area,
      apply_whatsapp, apply_email, apply_url,
      category_id, type_id, location_id,
      job_submissions!job_submissions_job_id_fkey(id, contact_name, contact_email, contact_phone, payments(status, external_id, amount_idr))
    `)
    .eq("management_token", token)
    .maybeSingle();

  if (!job) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="font-heading text-xl font-bold">Link tidak valid</h1>
        <p className="mt-2 text-sm text-muted-foreground">Token pengelolaan tidak ditemukan atau sudah tidak berlaku.</p>
      </div>
    );
  }

  const j = job as unknown as JobRow;
  const subs = Array.isArray(j.job_submissions) ? j.job_submissions : (j.job_submissions ? [j.job_submissions] : []);
  const submission = subs[0] ?? null;
  const payments = submission?.payments ?? [];
  const payment = Array.isArray(payments) ? payments[0] ?? null : null;

  const [{ data: categories }, { data: types }, { data: locations }, packagesRaw] = await Promise.all([
    supabaseAdmin.from("job_categories").select("id,slug,name").eq("is_active", true).order("sort_order"),
    supabaseAdmin.from("job_types").select("id,name").eq("is_active", true).order("sort_order"),
    supabaseAdmin.from("job_locations").select("id,slug,name,areas").eq("is_active", true).order("sort_order"),
    getActivePackages().catch(() => [] as JobPackage[]),
  ]);

  const jobData = {
    id: j.id, slug: j.slug, title: j.title, status: j.status,
    rejectionReason: j.rejection_reason,
    publicationStart: j.publication_start, publicationEnd: j.publication_end,
    createdAt: j.created_at,
    description: j.description ?? "", responsibilities: j.responsibilities ?? [],
    requirements: j.requirements ?? [], benefits: j.benefits ?? [],
    skills: j.skills ?? [], languages: j.languages ?? [],
    salaryMin: j.salary_min ?? "", salaryMax: j.salary_max ?? "",
    salaryVisible: j.salary_visible, experience: j.experience ?? "",
    education: j.education ?? "", positions: j.positions,
    workMode: j.work_mode, deadline: j.deadline ?? "",
    area: j.area ?? "",
    applyWhatsapp: j.apply_whatsapp ?? "", applyEmail: j.apply_email ?? "",
    applyUrl: j.apply_url ?? "",
    categoryId: j.category_id, typeId: j.type_id, locationId: j.location_id,
    contactName: submission?.contact_name ?? "", contactEmail: submission?.contact_email ?? "",
    contactPhone: submission?.contact_phone ?? "",
  };

  return (
    <>
      <PageHeader
        title="Status Lowongan Anda"
        subtitle={`ID Pengajuan: BK-${token.slice(0, 8).toUpperCase()}`}
      />
      <div className="container-page py-8">
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-heading text-xl font-bold">{j.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">Status: {j.status}</p>
          </div>

          {j.status === "CHANGES_REQUESTED" && j.rejection_reason && (
            <div className="rounded-2xl border border-orange-200 bg-orange-50 p-5">
              <h3 className="font-heading text-sm font-bold text-orange-800">Perubahan yang Diminta</h3>
              <p className="mt-1 text-sm text-orange-700">{j.rejection_reason}</p>
            </div>
          )}

          {j.status === "CHANGES_REQUESTED" ? (
            <EditJobForm
              token={token}
              job={jobData}
              categories={(categories ?? []) as JobCategory[]}
              types={(types ?? []) as JobType[]}
              locations={(locations ?? []) as JobLocation[]}
            />
          ) : (
            <div className="rounded-2xl border border-border bg-card p-5 space-y-2 text-sm">
              <p><strong>Status:</strong> {j.status}</p>
              {payment && <p><strong>Pembayaran:</strong> {payment.status} - Rp{payment.amount_idr?.toLocaleString("id-ID")}</p>}
              {j.publication_start && <p><strong>Tayang sejak:</strong> {new Date(j.publication_start).toLocaleDateString("id-ID")}</p>}
              {j.publication_end && <p><strong>Berakhir:</strong> {new Date(j.publication_end).toLocaleDateString("id-ID")}</p>}
              {j.rejection_reason && j.status === "REJECTED" && <p><strong>Alasan ditolak:</strong> {j.rejection_reason}</p>}
              {j.status === "PUBLISHED" && (
                <a className="inline-block text-primary underline" href={`/jobs/${j.slug}`}>Lihat lowongan</a>
              )}
            </div>
          )}

          <p className="text-center text-xs text-muted-foreground">Simpan link ini: link ini adalah akses Anda untuk mengelola lowongan.</p>
        </div>
      </div>
    </>
  );
}

