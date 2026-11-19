import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedJobBySlug, getRelatedJobs } from "@/lib/repositories/public-jobs";
import JobDetailView from "@/components/jobs/job-detail-view";
import JsonLd from "@/components/seo/jsonld";
import { SITE_NAME, absoluteUrl, plainText, siteUrl } from "@/lib/seo";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { job } = await getPublishedJobBySlug(slug);
  // 404 from generateMetadata so the status is real (the app shell in
  // app/loading.tsx is already streamed by the time the page body runs).
  if (!job) notFound();

  const title = `${job.title} di ${job.company} — Loker & Lowongan Kerja Bali`;
  const description = plainText(job.description, 160);

  return {
    title,
    description,
    keywords: [
      job.title.toLowerCase(),
      `${job.title.toLowerCase()} bali`,
      `loker ${job.title.toLowerCase()} bali`,
      `lowongan ${job.title.toLowerCase()} bali`,
      "loker bali",
      "lowongan kerja bali",
      job.company,
      job.area || job.regency,
      "balikerja",
    ].filter(Boolean) as string[],
    alternates: { canonical: `/jobs/${job.slug}` },
    openGraph: {
      title,
      description,
      type: "article",
      siteName: SITE_NAME,
      locale: "id_ID",
      url: absoluteUrl(`/jobs/${job.slug}`),
      ...(job.logo ? { images: [{ url: job.logo, alt: `${job.company} logo` }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(job.logo ? { images: [job.logo] } : {}),
    },
  };
}

export default async function JobDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const { job, closed } = await getPublishedJobBySlug(slug);
  if (!job) notFound();
  const relatedJobs = await getRelatedJobs(job.id, job.categorySlugs ?? [job.categorySlug]);

  const salaryVisible = job.salaryVisible && job.salaryMin;
  const jobUrl = absoluteUrl(`/jobs/${job.slug}`);
  const postedDate = job.publishedAt ? new Date(job.publishedAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
  const defaultValidThrough = new Date(
    (job.publishedAt ? new Date(job.publishedAt).getTime() : Date.now()) + 60 * 24 * 60 * 60 * 1000
  ).toISOString().slice(0, 10);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    "@id": `${jobUrl}#job`,
    title: job.title,
    description: plainText(job.description, 500),
    identifier: { "@type": "PropertyValue", name: SITE_NAME, value: job.slug },
    url: jobUrl,
    datePosted: postedDate,
    validThrough: job.deadline || defaultValidThrough,
    hiringOrganization: {
      "@type": "Organization",
      name: job.company,
      ...(job.logo ? { logo: job.logo } : {}),
      ...(job.website ? { sameAs: [job.website.startsWith("http") ? job.website : `https://${job.website}`] } : {}),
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
    ...(job.workMode === "remote" ? { jobLocationType: "TELECOMMUTE" } : {}),
    ...(salaryVisible
      ? {
          baseSalary: {
            "@type": "MonetaryAmount",
            currency: "IDR",
            value: {
              "@type": "QuantitativeValue",
              minValue: job.salaryMin,
              maxValue: job.salaryMax || undefined,
              unitText: "MONTH",
            },
          },
        }
      : {}),
    ...(job.requirements.length ? { qualifications: job.requirements.map((r) => plainText(r, 200)).filter(Boolean) } : {}),
    ...(job.responsibilities.length ? { responsibilities: job.responsibilities.map((r) => plainText(r, 200)).filter(Boolean) } : {}),
    ...(job.benefits.length ? { jobBenefits: job.benefits.map((b) => plainText(b, 200)).filter(Boolean) } : {}),
    ...(job.skills.length ? { skills: job.skills.map((s) => plainText(s, 100)).filter(Boolean) } : {}),
    ...(job.applyMethods.web ? { directApply: true } : {}),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Beranda", item: `${siteUrl()}/` },
      { "@type": "ListItem", position: 2, name: "Lowongan Kerja Bali", item: `${siteUrl()}/jobs` },
      { "@type": "ListItem", position: 3, name: job.title, item: jobUrl },
    ],
  };

  return (
    <>
      <JsonLd data={[jsonLd, breadcrumbJsonLd]} />
      <JobDetailView job={job} relatedJobs={relatedJobs} closed={closed} />
    </>
  );
}
