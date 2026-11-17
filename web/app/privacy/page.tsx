import type { Metadata } from "next";
import LegalView from "@/components/legal/legal-view";
import { getLegalContent } from "@/lib/legal-content";

// Content is editable from the admin CMS, revalidate every 5 minutes.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Kebijakan Privasi — BaliKerja",
  description: "Bagaimana BaliKerja mengumpulkan, menggunakan, dan melindungi data Anda.",
  alternates: { canonical: "/privacy" },
};

export default async function PrivacyPage() {
  const content = await getLegalContent("privacy");
  return <LegalView doc="privacy" content={content} />;
}