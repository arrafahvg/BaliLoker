import "server-only";
import type { AdminRole } from "@/types/database";
import { createClient } from "@/lib/supabase/server";

/**
 * Admin authorization helpers (spec §45).
 * Authorization is enforced server-side here — never rely on frontend
 * route hiding. Every admin server action / route handler must call
 * `requireAdmin` (optionally with the roles allowed for the action).
 */

export interface AdminIdentity {
  id: string;
  email: string;
  role: AdminRole;
}

/** Role permission matrix (§45). */
const ROLE_PERMISSIONS: Record<AdminRole, string[]> = {
  SUPER_ADMIN: ["*"],
  ADMIN: ["jobs", "cms", "analytics", "settings", "moderation", "reports", "payments", "refunds", "audit", "notifications"],
  MODERATOR: ["moderation", "reports"],
  FINANCE: ["payments", "refunds"],
};

export function can(role: AdminRole, capability: string): boolean {
  const perms = ROLE_PERMISSIONS[role] ?? [];
  return perms.includes("*") || perms.includes(capability);
}

/**
 * Returns the current admin identity, or null when the visitor is not an
 * authenticated, active admin. Verifies the Supabase session AND the
 * `admins` table (login is denied for auth users without an admins row).
 */
export async function getAdmin(): Promise<AdminIdentity | null> {
  // Supabase not configured yet (Phase-1 guard) — treat as logged out.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return null;
  }

  const supabase = await createClient();

  const { data: userData, error } = await supabase.auth.getUser();
  if (error || !userData.user) return null;

  // Service-role lookup would be needed to bypass RLS, but the "admins read
  // own row" RLS policy lets the admin read their own row with anon client.
  const { data: admin, error: adminError } = await supabase
    .from("admins")
    .select("id, email, role, is_active")
    .eq("id", userData.user.id)
    .single();

  if (adminError || !admin || !admin.is_active) return null;

  return {
    id: admin.id,
    email: admin.email,
    role: admin.role as AdminRole,
  };
}

/**
 * Throws when the current user is not an admin permitted `capability`.
 * Use at the top of every admin Server Action / Route Handler.
 */
export async function requireAdmin(capability?: string): Promise<AdminIdentity> {
  const admin = await getAdmin();
  if (!admin) {
    throw new Error("UNAUTHORIZED: admin session required");
  }
  if (capability && !can(admin.role, capability)) {
    throw new Error(`FORBIDDEN: role ${admin.role} lacks capability ${capability}`);
  }
  return admin;
}
