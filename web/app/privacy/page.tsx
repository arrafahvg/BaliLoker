import type { Metadata } from "next";
import LegalView from "@/components/legal/legal-view";

export const metadata: Metadata = {
  title: "Kebijakan Privasi — BaliKerja",
  description: "Bagaimana BaliKerja mengumpulkan, menggunakan, dan melindungi data Anda.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <LegalView doc="privacy" />;
}