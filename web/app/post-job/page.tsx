import type { Metadata } from "next";
import PostJobView from "@/components/postjob/post-job-view";
import { getActivePackages } from "@/lib/repositories/posting";

export const metadata: Metadata = {
  title: "Pasang Lowongan Kerja di Bali",
  description: "Pasang lowongan kerja di Bali mulai dari murah. Tanpa akun, diperiksa admin sebelum ditayangkan.",
  alternates: { canonical: "/post-job" },
};

export const dynamic = "force-dynamic";

export default async function PostJobPage() {
  const packages = await getActivePackages();
  return <PostJobView packages={packages} />;
}
