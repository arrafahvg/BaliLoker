import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import AuditLogsList from "./AuditLogsList";

export const metadata: Metadata = {
  title: "Audit Logs — BaliKerja Admin",
  robots: { index: false, follow: false },
};

interface AuditLogsPageProps {
  searchParams: Promise<{ action?: string; entity?: string; days?: string; page?: string }>;
}

const PAGE_SIZE = 25;
const DAY_OPTIONS = [7, 30, 90, 0];

/** Read-only audit trail viewer (spec §46). Every admin action lands here. */
export default async function AuditLogsPage({ searchParams }: AuditLogsPageProps) {
  await requireAdmin("audit");

  const { action, entity, days, page } = await searchParams;
  const currentAction = action?.trim() ?? "";
  const currentEntity = entity?.trim() ?? "";
  const parsedDays = parseInt(days || "0", 10);
  const currentDays = DAY_OPTIONS.includes(parsedDays) ? parsedDays : 0;
  const currentPage = Math.max(1, parseInt(page || "1", 10) || 1);
  const offset = (currentPage - 1) * PAGE_SIZE;

  let query = supabaseAdmin
    .from("audit_logs")
    .select(
      "id, action, entity, entity_id, previous_value, new_value, created_at, admins(id, full_name, email)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);

  if (currentAction) {
    query = query.ilike("action", `%${currentAction.toUpperCase()}%`);
  }
  if (currentEntity) {
    query = query.eq("entity", currentEntity);
  }
  if (currentDays > 0) {
    const since = new Date();
    since.setDate(since.getDate() - currentDays);
    query = query.gte("created_at", since.toISOString());
  }

  const { data, count, error } = await query;
  if (error) throw new Error(`AUDIT_LOGS_FAILED: ${error.message}`);

  const logs = (data ?? []).map((log) => {
    const adminRow = Array.isArray(log.admins) ? log.admins[0] : log.admins;
    return {
      id: log.id as string,
      action: log.action as string,
      entity: log.entity as string,
      entityId: (log.entity_id as string | null) ?? "—",
      previousValue: (log.previous_value as Record<string, unknown> | null) ?? null,
      newValue: (log.new_value as Record<string, unknown> | null) ?? null,
      createdAt: log.created_at as string,
      adminName: adminRow?.full_name || adminRow?.email || "System",
    };
  });

  const total = count ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE) || 1;

  const { data: entityRows } = await supabaseAdmin.from("audit_logs").select("entity");
  const entities = [...new Set((entityRows ?? []).map((r) => r.entity))].sort();

  return (
    <AdminDashboardLayout>
      <AuditLogsList
        logs={logs}
        entities={entities}
        totalCount={total}
        currentPage={currentPage}
        totalPages={totalPages}
        currentAction={currentAction}
        currentEntity={currentEntity}
        currentDays={currentDays}
      />
    </AdminDashboardLayout>
  );
}
