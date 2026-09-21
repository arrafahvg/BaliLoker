import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AdminDashboardLayout from "../../admin-shell";
import { requireAdmin } from "@/lib/admin-auth";
import { getEventByIdForAdmin } from "@/lib/repositories/events";
import EventForm from "@/components/admin/events/event-form";

export const metadata: Metadata = {
  title: "Edit Acara — BaliKerja Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminEditEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin("cms");
  const { id } = await params;

  const event = await getEventByIdForAdmin(id);
  if (!event) notFound();

  return (
    <AdminDashboardLayout>
      <EventForm initialEvent={event} />
    </AdminDashboardLayout>
  );
}
