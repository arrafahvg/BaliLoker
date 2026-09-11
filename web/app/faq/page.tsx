import type { Metadata } from "next";
import LegalView from "@/components/legal/legal-view";
import { getLegalContent } from "@/lib/legal-content";

// Content is editable from the admin CMS, so render dynamically.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pertanyaan Umum — BaliKerja",
  description: "Jawaban untuk pertanyaan umum tentang lowongan kerja, pembayaran, dan pengembalian dana di BaliKerja.",
  alternates: { canonical: "/faq" },
};

export default async function FaqPage() {
  const content = await getLegalContent("faq");
  return <LegalView doc="faq" content={content} />;
}