import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import ManageJobView from "@/components/manage/manage-job-view";

export const metadata: Metadata = {
  title: "Status Lowongan — BaliKerja",
  robots: { index: false },
};

export default async function ManageJobPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data: job } = await supabaseAdmin
    .from("jobs").select("id").eq("management_token", token).maybeSingle();
  if (!job) notFound();
  return <ManageJobView token={token} />;
}
