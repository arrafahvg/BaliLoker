import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import NotificationsList from "./NotificationsList";

export const metadata: Metadata = {
  title: "Notifications — BaliKerja Admin",
  robots: { index: false, follow: false },
};

interface NotificationsPageProps {
  searchParams: Promise<{ status?: string; channel?: string; page?: string }>;
}

const PAGE_SIZE = 25;
const VALID_STATUSES = ["QUEUED", "SENT", "FAILED"];

/** Notification queue operations view (spec §37) — retry failed/queued sends. */
export default async function NotificationsPage({ searchParams }: NotificationsPageProps) {
  await requireAdmin("notifications");

  const { status, channel, page } = await searchParams;
  const currentStatus = status && VALID_STATUSES.includes(status) ? status : "ALL";
  const currentChannel = channel?.trim() ?? "ALL";
  const currentPage = Math.max(1, parseInt(page || "1", 10) || 1);
  const offset = (currentPage - 1) * PAGE_SIZE;

  let query = supabaseAdmin
    .from("notifications")
    .select("id, channel, recipient, template_key, status, error, sent_at, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);

  if (currentStatus !== "ALL") query = query.eq("status", currentStatus);
  if (currentChannel !== "ALL") query = query.eq("channel", currentChannel);

  // Run the list and the 3 status counts in PARALLEL (perf note §Known issues).
  const [listRes, sentRes, queuedRes, failedRes] = await Promise.all([
    query,
    supabaseAdmin.from("notifications").select("id", { count: "exact", head: true }).eq("status", "SENT"),
    supabaseAdmin.from("notifications").select("id", { count: "exact", head: true }).eq("status", "QUEUED"),
    supabaseAdmin.from("notifications").select("id", { count: "exact", head: true }).eq("status", "FAILED"),
  ]);

  const { data, count, error } = listRes;
  if (error) throw new Error(`NOTIFICATIONS_FAILED: ${error.message}`);

  const rows = (data ?? []).map((n) => ({
    id: n.id,
    channel: n.channel,
    recipient: n.recipient,
    templateKey: n.template_key,
    status: n.status,
    error: n.error,
    sentAt: n.sent_at,
    createdAt: n.created_at,
  }));

  const sentCount = sentRes.count;
  const queuedCount = queuedRes.count;
  const failedCount = failedRes.count;

  const total = count ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE) || 1;

  return (
    <AdminDashboardLayout>
      <NotificationsList
        notifications={rows}
        totalCount={total}
        currentPage={currentPage}
        totalPages={totalPages}
        currentStatus={currentStatus}
        currentChannel={currentChannel}
        counts={{ sent: sentCount ?? 0, queued: queuedCount ?? 0, failed: failedCount ?? 0 }}
      />
    </AdminDashboardLayout>
  );
}
