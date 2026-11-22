import { NextResponse } from "next/server";
import { siteUrl, SITE_NAME, siteDescriptionEn } from "@/lib/seo";

/**
 * /.well-known/ard.json — Agentic Resource Discovery manifest
 *
 * Tells AI agent registries (Neuronto, WellKnown, ARD Registry Hub, etc.)
 * what tools and capabilities BaliKerja exposes. Agents can then discover
 * and interact with the site's search and job-posting features without
 * needing them pre-wired.
 *
 * Spec: ARD v0.91 (Proposal, 2026-08-26) — https://ardregistry.net/
 * Path: /.well-known/ard.json  (the canonical path as of v0.91)
 *
 * Type used: no MCP server (we have no MCP endpoint) — instead we use the
 * standard "web" action type to describe the interactive tools on the site.
 */
export const dynamic = "force-static";
export const revalidate = 86400;

export function GET() {
  const base = siteUrl();

  const manifest = {
    specVersion: "1.0",
    host: {
      displayName: SITE_NAME,
      identifier: `did:web:${new URL(base).hostname}`,
      documentationUrl: `${base}/guide`,
      termsOfServiceUrl: `${base}/terms`,
      privacyPolicyUrl: `${base}/privacy`,
    },
    entries: [
      {
        identifier: `urn:air:${new URL(base).hostname}:search:jobs`,
        displayName: "Search Bali Job Listings",
        type: "application/json",
        url: `${base}/jobs`,
        description:
          "Search and filter hundreds of verified job listings across Bali, Indonesia. " +
          "Filter by keyword, location (Denpasar, Badung, Gianyar, etc.), category " +
          "(hospitality, F&B, IT, retail, admin, creative), job type, work mode, " +
          "experience level, and salary range.",
        capabilities: ["keyword_search", "location_filter", "category_filter", "salary_filter"],
        representativeQueries: [
          "find hospitality jobs in Canggu Bali",
          "loker barista di Seminyak",
          "IT jobs in Denpasar Bali",
          "part-time jobs in Ubud Gianyar",
          "hotel jobs in Badung Bali with salary above 3 juta",
        ],
      },
      {
        identifier: `urn:air:${new URL(base).hostname}:action:post-job`,
        displayName: "Post a Job Listing in Bali",
        type: "application/json",
        url: `${base}/post-job`,
        description:
          "Employers can post job vacancies targeting Bali job seekers. " +
          "Listings are reviewed by the BaliKerja admin team before going live. " +
          "Packages available: Basic, Featured (7-day highlight), Premium (30-day highlight). " +
          "Pricing starts from an affordable rate.",
        capabilities: ["job_posting", "employer_tools"],
        representativeQueries: [
          "how to post a job listing in Bali",
          "pasang lowongan kerja di Bali",
          "advertise a vacancy for hotel staff in Bali",
          "hire a barista in Seminyak",
        ],
      },
      {
        identifier: `urn:air:${new URL(base).hostname}:tool:cv-maker`,
        displayName: "Free CV / Resume Builder for Bali Job Seekers",
        type: "application/json",
        url: `${base}/cv`,
        description:
          "Free online CV and resume builder designed for Indonesian job seekers applying " +
          "to jobs in Bali. Generates a professional PDF CV in minutes. " +
          "Multiple templates available. No account or registration required.",
        capabilities: ["cv_creation", "pdf_export", "resume_builder"],
        representativeQueries: [
          "buat CV untuk melamar kerja di Bali",
          "free CV maker Indonesia",
          "make a resume for Bali hotel jobs",
          "template CV bahasa Indonesia",
        ],
      },
      {
        identifier: `urn:air:${new URL(base).hostname}:info:pricing`,
        displayName: "BaliKerja Employer Pricing",
        type: "application/json",
        url: `${base}/pricing`,
        description:
          "Transparent pricing for employers posting job listings on BaliKerja. " +
          "Three tiers: Basic (standard listing), Featured (highlighted for 7 days), " +
          "Premium (top placement for 30 days). All listings are reviewed before going live. " +
          "Free for job seekers.",
        capabilities: ["pricing_information"],
        representativeQueries: [
          "how much does it cost to post a job in Bali",
          "BaliKerja employer pricing",
          "biaya pasang lowongan BaliKerja",
        ],
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/ard+json",
      "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=3600",
    },
  });
}
