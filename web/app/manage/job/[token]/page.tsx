import type { Metadata } from "next";
import ManageJobView from "@/components/manage/manage-job-view";

export const metadata: Metadata = {
  title: "Status Lowongan — BaliKerja",
  robots: { index: false },
};

export default function ManageJobPage() {
  return <ManageJobView />;
}