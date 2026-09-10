import type { Metadata } from "next";
import GuideView from "@/components/guide/guide-view";

export const metadata: Metadata = {
  title: "Cara Pakai — BaliKerja",
  description: "Panduan cara melamar lowongan dan memasang lowongan di BaliKerja.",
  alternates: { canonical: "/guide" },
};

export default function GuidePage() {
  return <GuideView />;
}