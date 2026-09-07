import type { Metadata } from "next";
import LegalView from "@/components/legal/legal-view";

export const metadata: Metadata = {
  title: "Pertanyaan Umum — BaliKerja",
  description: "Jawaban untuk pertanyaan umum tentang lowongan kerja, pembayaran, dan pengembalian dana di BaliKerja.",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  return <LegalView doc="faq" />;
}