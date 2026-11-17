import type { Metadata } from "next";
import LegalView from "@/components/legal/legal-view";
import { getLegalContent } from "@/lib/legal-content";

// Content is editable from the admin CMS, revalidate every 5 minutes.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Pertanyaan Umum — BaliKerja",
  description: "Jawaban untuk pertanyaan umum tentang lowongan kerja, pembayaran, dan pengembalian dana di BaliKerja.",
  alternates: { canonical: "/faq" },
};

export default async function FaqPage() {
  const content = await getLegalContent("faq");
  return <LegalView doc="faq" content={content} />;
}