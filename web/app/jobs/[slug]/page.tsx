import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedJobBySlug, getPublishedJobs } from "@/lib/repositories/public-jobs";
import JobDetailView from "@/components/jobs/job-detail-view";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { job } = await getPublishedJobBySlug(slug);
  if (!job) return { title: "Lowongan tidak ditemukan" };

  const title = `${job.title} di ${job.company} — Lowongan Kerja di Bali`;
  const description = job.description.slice(0, 160);

  return {
    title,
    description,
    alternates: { canonical: `/jobs/${job.slug}` },
    openGraph: {
      title,
      description,
      type: "article",
      images: job.logo ? [{ url: job.logo }] : undefined,
    },
  };
}

export default async function JobDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const { job, closed } = await getPublishedJobBySlug(slug);
  if (!job) notFound();
  const relatedJobs = (await getPublishedJobs()).filter((item) => item.categorySlug === job.categorySlug && item.id !== job.id);

  const salaryVisible = job.salaryVisible && job.salaryMin;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: job.description,
    hiringOrganization: {
      "@type": "Organization",
      name: job.company,
      logo: job.logo || undefined,
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: job.area || job.regency,
        addressRegion: "Bali",
        addressCountry: "ID",
      },
    },
    employmentType: job.type.toUpperCase().replace("-", "_"),
    datePosted: new Date(Date.now() - job.publishedDaysAgo * 86400000).toISOString().slice(0, 10),
    validThrough: job.deadline,
    baseSalary: salaryVisible
      ? {
          "@type": "MonetaryAmount",
          currency: "IDR",
          value: {
            "@type": "QuantitativeValue",
            minValue: job.salaryMin,
            maxValue: job.salaryMax || undefined,
            unitText: "MONTH",
          },
        }
      : undefined,
    jobLocationType: job.workMode === "remote" ? "TELECOMMUTE" : undefined,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <JobDetailView job={job} relatedJobs={relatedJobs} closed={closed} />
    </>
  );
}
