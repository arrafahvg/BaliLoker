import { supabaseAdmin } from "@/lib/supabase/admin";
import { getPendingPayment } from "@/lib/payment/service";
import { pickPrimaryPayment } from "@/lib/payment/reconcile";
import type { JobCategory, JobLocation, JobType } from "@/types/database";
import type { Lang } from "@/types";
import { translations } from "@/lib/i18n/translations";
import { allTitles, titlesLabel } from "@/lib/job-titles";
import { ShieldAlert, Users, FileText, Eye, Download } from "lucide-react";
import PageHeader from "@/components/layout/page-header";
import CopyLinkButton from "./copy-link-button";
import EditJobForm from "./edit-job-form";
import PaymentPanel from "./payment-panel";
import PaymentStatusCheck from "./payment-status-check";

interface Submission {
  id: string; contact_name?: string; contact_email?: string; contact_phone?: string;
  payments?: { status: string; external_id: string; amount_idr: number; created_at?: string | null }[];
}
interface JobRow {
  id: string; slug: string; title: string; status: string; rejection_reason: string | null;
  /** Additional role titles for the same posting (migration 025). */
  extra_titles: string[] | null;
  management_token: string; publication_start: string | null; publication_end: string | null;
  created_at: string; description: string | null; responsibilities: string[] | null;
  requirements: string[] | null; benefits: string[] | null; skills: string[] | null;
  languages: string[] | null; salary_min: number | null; salary_max: number | null;
  salary_visible: boolean; experience: string | null; education: string | null;
  positions: number; work_mode: string; deadline: string | null; area: string | null;
  company_name: string | null;
  apply_whatsapp: string | null; apply_email: string | null; apply_url: string | null;
  category_id: string; type_id: string; location_id: string;
  job_submissions: Submission[] | Submission | null;
}

interface Applicant {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  note: string;
  cv_path: string;
  cv_name: string;
  created_at: string;
}

interface ManageJobPageProps { token: string; lang?: Lang; }

export default async function ManageJobView({ token, lang = "id" }: ManageJobPageProps) {
  const t = (key: string) => translations[lang]?.[key] ?? key;
  const { data: job } = await supabaseAdmin
    .from("jobs")
    .select(`
      id, slug, title, extra_titles, status, rejection_reason, management_token,
      publication_start, publication_end, created_at,
      description, responsibilities, requirements, benefits, skills, languages,
      salary_min, salary_max, salary_visible, experience, education, positions,
      work_mode, deadline, area,
      apply_whatsapp, apply_email, apply_url, apply_web,
      company_name,
      category_id, type_id, location_id,
      job_submissions!job_submissions_job_id_fkey(id, contact_name, contact_email, contact_phone, payments(status, external_id, amount_idr, created_at))
    `)
    .eq("management_token", token)
    .maybeSingle();

  if (!job) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="font-heading text-xl font-bold">{t("manage_invalid_title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("manage_invalid_body")}</p>
      </div>
    );
  }

  const j = job as unknown as JobRow & { apply_web: boolean };
  const subs = Array.isArray(j.job_submissions) ? j.job_submissions : (j.job_submissions ? [j.job_submissions] : []);
  const submission = subs[0] ?? null;
  const payments = submission?.payments ?? [];
  // After "change payment method" several payment rows exist; showing `payments[0]`
  // read the OLD cancelled row while a newer PAID one was ignored (stale status).
  // Prefer the settled row, else the newest by created_at.
  const payment = pickPrimaryPayment(payments);

  // An unfinished order (the employer closed Midtrans Snap before paying) must
  // always be resumable from this page — before this, the page only printed
  // "PENDING_PAYMENT" and there was no payment link anywhere (owner-reported).
  const pendingPayment =
    submission && j.status === "PENDING_PAYMENT"
      ? await getPendingPayment({ submissionId: String(submission.id) })
      : null;

  // Applicants (only exist when the employer enabled apply-via-website).
  let applicants: (Applicant & { cvUrl: string | null })[] = [];
  if (j.apply_web) {
    const { data: apps } = await supabaseAdmin
      .from("job_seeker_applications")
      .select("id, full_name, email, phone, note, cv_path, cv_name, created_at")
      .eq("job_id", j.id)
      .order("created_at", { ascending: false });
    const rows = (apps ?? []) as Applicant[];
    applicants = await Promise.all(
      rows.map(async (a) => {
        const { data } = await supabaseAdmin.storage.from("cvs").createSignedUrl(a.cv_path, 3600);
        return { ...a, cvUrl: data?.signedUrl ?? null };
      })
    );
  }

  const [{ data: categories }, { data: types }, { data: locations }] = await Promise.all([
    supabaseAdmin.from("job_categories").select("id,slug,name").eq("is_active", true).order("sort_order"),
    supabaseAdmin.from("job_types").select("id,name").eq("is_active", true).order("sort_order"),
    supabaseAdmin.from("job_locations").select("id,slug,name,areas").eq("is_active", true).order("sort_order"),
  ]);

  const jobData = {
    id: j.id, slug: j.slug, title: j.title, status: j.status,
    /** All advertised roles, primary first (migration 025). */
    extraTitles: (j.extra_titles ?? []) as string[],
    company: j.company_name ?? "",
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
        title={t("manage_title")}
        subtitle={`ID Pengajuan: BK-${token.slice(0, 8).toUpperCase()}`}
      />
      <div className="container-page py-8">
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-heading text-xl font-bold">{titlesLabel(allTitles(j.title, (j.extra_titles ?? []) as string[]))}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("manage_status_label")}: {j.status}</p>
            <div className="mt-3">
              {j.status === "PUBLISHED" ? (
              <a className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground" href={`/jobs/${j.slug}`} target="_blank" rel="noopener noreferrer">View Live Job</a>
            ) : (
              <a className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground" href={`/manage/job/${token}/preview`} target="_blank" rel="noopener noreferrer">Preview & Edit</a>
            )}
            </div>
          </div>

          {j.status === "PENDING_PAYMENT" ? (
            <details className="rounded-2xl border border-border bg-card p-5">
              <summary className="cursor-pointer font-heading text-base font-bold">Edit job</summary>
              <div className="mt-4">
                <EditJobForm
                  token={token}
                  job={jobData}
                  categories={(categories ?? []) as JobCategory[]}
                  types={(types ?? []) as JobType[]}
                  locations={(locations ?? []) as JobLocation[]}
                />
              </div>
            </details>
          ) : (
            <div className="rounded-2xl border border-border bg-card p-5 space-y-2 text-sm">
              <p><strong>{t("manage_status_label")}:</strong> {j.status}</p>
              {payment && <p><strong>{t("manage_payment")}:</strong> {payment.status} - Rp{payment.amount_idr?.toLocaleString(lang === "id" ? "id-ID" : "en-US")}</p>}
              {payment && (
                <div className="pt-1">
                  {/* Manual re-check when a webhook callback was delayed/lost. */}
                  <PaymentStatusCheck token={token} />
                </div>
              )}
              {j.publication_start && <p><strong>{t("manage_published_since")}:</strong> {new Date(j.publication_start).toLocaleDateString(lang === "id" ? "id-ID" : "en-US")}</p>}
              {j.publication_end && <p><strong>{t("manage_ends")}:</strong> {new Date(j.publication_end).toLocaleDateString(lang === "id" ? "id-ID" : "en-US")}</p>}
              {j.rejection_reason && j.status === "REJECTED" && <p><strong>{t("manage_rejection_reason")}:</strong> {j.rejection_reason}</p>}
              {j.status === "PUBLISHED" ? (
                <a className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground" href={`/jobs/${j.slug}`} target="_blank" rel="noopener noreferrer">View Live Job</a>
              ) : (
                <a className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground" href={`/manage/job/${token}/preview`} target="_blank" rel="noopener noreferrer">Preview & Edit</a>
              )}
              {j.status === "PUBLISHED" && (
                <a className="inline-block text-primary underline" href={`/jobs/${j.slug}`}>{t("manage_view_listing")}</a>
              )}
            </div>
          )}

          {j.status === "PENDING_PAYMENT" ? (
            <PaymentPanel
              token={token}
              submissionId={String(submission?.id ?? "")}
              resumeUrl={pendingPayment?.resumeUrl ?? null}
              amountIdr={pendingPayment?.amountIdr ?? payment?.amount_idr ?? null}
            />
          ) : null}

          <p className="text-center text-xs text-muted-foreground">{t("manage_keep_link")}</p>

          {j.apply_web && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950">
              <p className="flex items-center gap-1.5 text-sm font-bold text-amber-800 dark:text-amber-300">
                <ShieldAlert className="h-4 w-4" />
                {t("manage_keep_private")}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800/90 dark:text-amber-300/90">
                {t("manage_privacy_warning")}
              </p>
              <CopyLinkButton token={token} />
            </div>
          )}

          {j.apply_web && (
            <div className="rounded-2xl border border-border bg-card p-5">
              <h2 className="flex items-center gap-2 font-heading text-base font-bold">
                <Users className="h-5 w-5 text-primary" />
                {t("manage_applicants_title")}
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                  {applicants.length} {t("manage_applicants_count")}
                </span>
              </h2>
              {applicants.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("manage_no_applicants")}
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {applicants.map((a) => (
                    <li key={a.id} className="rounded-xl border border-border p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground">{a.full_name}</p>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {a.email}{a.phone ? ` · ${a.phone}` : ""}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {t("applicant_applied_on")} {new Date(a.created_at).toLocaleDateString(lang === "id" ? "id-ID" : "en-US", { day: "numeric", month: "short", year: "numeric" })}
                          </p>
                        </div>
                      </div>
                      {a.note && (
                        <p className="mt-2 rounded-lg bg-secondary/60 p-2.5 text-xs text-foreground">{a.note}</p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {a.cvUrl ? (
                          <>
                            <a
                              href={a.cvUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                            >
                              <Eye className="h-3.5 w-3.5" /> {t("manage_view_cv")}
                            </a>
                            <a
                              href={a.cvUrl}
                              download={a.cv_name || "cv"}
                              className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
                            >
                              <Download className="h-3.5 w-3.5" /> {t("manage_download")}
                            </a>
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                            <FileText className="h-3.5 w-3.5" /> {a.cv_name || t("applicant_cv_missing")}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

