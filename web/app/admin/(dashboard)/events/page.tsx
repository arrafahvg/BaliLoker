import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { requireAdmin } from "@/lib/admin-auth";
import { getAllEventsForAdmin } from "@/lib/repositories/events";
import EventsTable from "@/components/admin/events/events-table";

export const metadata: Metadata = {
  title: "Kelola Acara & Event — BaliKerja Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminEventsPage() {
  await requireAdmin("cms");
  const events = await getAllEventsForAdmin();

  return (
    <AdminDashboardLayout>
      <EventsTable initialEvents={events} />
    </AdminDashboardLayout>
  );
}
