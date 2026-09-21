import type { Metadata } from "next";
import AdminDashboardLayout from "../../admin-shell";
import { requireAdmin } from "@/lib/admin-auth";
import EventForm from "@/components/admin/events/event-form";

export const metadata: Metadata = {
  title: "Tambah Acara Baru — BaliKerja Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminNewEventPage() {
  await requireAdmin("cms");

  return (
    <AdminDashboardLayout>
      <EventForm />
    </AdminDashboardLayout>
  );
}
