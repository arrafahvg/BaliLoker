import type { Metadata } from "next";
import PostJobView from "@/components/postjob/post-job-view";

export const metadata: Metadata = {
  title: "Pasang Lowongan Kerja di Bali",
  description: "Pasang lowongan kerja di Bali mulai Rp5.000. Tanpa akun, diperiksa admin sebelum ditayangkan.",
  alternates: { canonical: "/post-job" },
};

export default function PostJobPage() {
  return <PostJobView />;
}