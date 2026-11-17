import type { Metadata } from "next";
import LegalView from "@/components/legal/legal-view";
import { getLegalContent } from "@/lib/legal-content";

// Content is editable from the admin CMS, revalidate every 5 minutes.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Syarat & Ketentuan — BaliKerja",
  description: "Ketentuan penggunaan layanan BaliKerja untuk pemberi kerja dan pencari kerja.",
  alternates: { canonical: "/terms" },
};

export default async function TermsPage() {
  const content = await getLegalContent("terms");
  return <LegalView doc="terms" content={content} />;
}