import type { Metadata } from "next";
import LegalView from "@/components/legal/legal-view";
import { getLegalContent } from "@/lib/legal-content";

// Content is editable from the admin CMS, so render dynamically.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kebijakan Privasi — BaliKerja",
  description: "Bagaimana BaliKerja mengumpulkan, menggunakan, dan melindungi data Anda.",
  alternates: { canonical: "/privacy" },
};

export default async function PrivacyPage() {
  const content = await getLegalContent("privacy");
  return <LegalView doc="privacy" content={content} />;
}