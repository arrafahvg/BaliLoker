import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Globe, AtSign } from "lucide-react";
import { getCompanyPublicPage } from "@/lib/repositories/public-jobs";
import { LogoImage } from "@/components/ui/logo-image";
import PageHeader from "@/components/layout/page-header";
import JobCard from "@/components/jobs/job-card";
import { SITE_NAME, absoluteUrl } from "@/lib/seo";
import { decodeSlugParam } from "@/lib/utils";

interface PageProps {
  params: Promise<{ slug: string }>;
}

/**
 * Both the 404 and the canonical-slug decision live here, in `generateMetadata`,
 * so they happen before the app shell (see `app/loading.tsx`) is streamed. A
 * `notFound()` / `permanentRedirect()` raised later in the page body can no
 * longer change the HTTP status, which used to leave Google with a 200
 * "soft 404" for every unknown company URL.
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = await getCompanyPublicPage(slug);
  if (!page) notFound();

  const { company, canonicalSlug } = page;
  if (decodeSlugParam(slug) !== canonicalSlug) permanentRedirect(`/companies/${canonicalSlug}`);

  const name = company.name;
  const title = `${name} — Lowongan Kerja di Bali`;
  const description = company.description?.slice(0, 160) || `Lihat lowongan kerja terbaru dari ${name} di BaliKerja.`;
  return {
    title,
    description,
    alternates: { canonical: `/companies/${canonicalSlug}` },
    openGraph: { title, description, type: "profile", siteName: SITE_NAME, locale: "id_ID", url: absoluteUrl(`/companies/${canonicalSlug}`) },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function CompanyPage({ params }: PageProps) {
  const { slug } = await params;
  const page = await getCompanyPublicPage(slug);
  if (!page) notFound();
  const { company, jobs, canonicalSlug } = page;

  // Same guard as generateMetadata, in case the page is reached without it.
  if (decodeSlugParam(slug) !== canonicalSlug) permanentRedirect(`/companies/${canonicalSlug}`);

  return (
    <>
      <PageHeader title={company.name} subtitle={jobs.length > 0 ? `${jobs.length} lowongan aktif` : "Belum ada lowongan aktif"} />
      <div className="container-page py-8">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-border bg-secondary">
                <LogoImage src={company.logo_url ?? ""} alt={company.name} name={company.name} />
              </div>
              <div className="min-w-0 flex-1">
                {company.description ? (
                  <p className="text-sm leading-relaxed text-muted-foreground">{company.description}</p>
                ) : (
                  <p className="text-sm italic text-muted-foreground">Belum ada deskripsi perusahaan.</p>
                )}
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  {company.website && (
                    <a
                      href={company.website.startsWith("http") ? company.website : `https://${company.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-primary hover:underline"
                    >
                      <Globe className="h-4 w-4" /> Website
                    </a>
                  )}
                  {company.instagram && (
                    <a
                      href={`https://instagram.com/${company.instagram.replace(/^@/, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-primary hover:underline"
                    >
                      <AtSign className="h-4 w-4" /> Instagram
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          <h2 className="mb-4 mt-10 font-heading text-xl font-bold">
            {jobs.length > 0 ? "Lowongan Aktif" : "Tidak ada lowongan aktif"}
          </h2>
          {jobs.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
              Perusahaan ini belum memiliki lowongan aktif saat ini.{" "}
              <Link href="/jobs" className="text-primary hover:underline">
                Lihat lowongan lainnya
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </>
  );
}