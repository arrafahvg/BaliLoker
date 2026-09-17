import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CvEditorView from "@/components/cv/cv-editor-view";
import { getCvDocumentByToken } from "@/lib/cv/repository";
import { emptyCvData, parseCvData } from "@/lib/cv/resume";

/**
 * Private CV editor. The URL token IS the credential (no job-seeker accounts),
 * exactly like `/manage/job/[token]` — so it must never be cached or indexed.
 */
export const metadata: Metadata = {
  title: "Editor CV — BaliKerja",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CvEditorPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await getCvDocumentByToken(token);
  if (!row) notFound();

  // Repair anything stored by an older/partial payload instead of crashing.
  const parsed = parseCvData(row.data);
  const data = parsed.data ?? emptyCvData(row.lang === "en" ? "en" : "id");

  return <CvEditorView token={token} initialData={data} purchased={row.status === "PURCHASED"} />;
}