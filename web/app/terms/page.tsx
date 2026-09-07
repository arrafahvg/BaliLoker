import type { Metadata } from "next";
import LegalView from "@/components/legal/legal-view";

export const metadata: Metadata = {
  title: "Syarat & Ketentuan — BaliKerja",
  description: "Ketentuan penggunaan layanan BaliKerja untuk pemberi kerja dan pencari kerja.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return <LegalView doc="terms" />;
}