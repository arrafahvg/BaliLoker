import type { Metadata } from "next";
import { Suspense } from "react";
import JobsView from "@/components/jobs/jobs-view";

export const metadata: Metadata = {
  title: "Lowongan Kerja di Bali",
  description: "Cari dan filter lowongan kerja terbaru di Bali berdasarkan lokasi, kategori, dan tipe pekerjaan.",
  alternates: { canonical: "/jobs" },
};

export default function JobsPage() {
  return (
    <Suspense fallback={<div className="container-page py-16 text-center text-muted-foreground">Loading…</div>}>
      <JobsView />
    </Suspense>
  );
}