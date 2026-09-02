"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getAdmin } from "@/lib/admin-auth";

/**
 * Admin sign-in (spec §45 + §44 login throttling).
 * A successful login requires BOTH a valid Supabase Auth session AND an
 * active row in `admins` — auth users without an admins row are rejected.
 */

// Simple in-memory throttle: 5 failed attempts per IP per 10 minutes.
// For multi-instance deployments move this to Supabase/Upstash (noted in tracker).
const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000;

function throttleCheck(ip: string): boolean {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) {
    attempts.set(ip, { count: 0, resetAt: now + WINDOW_MS });
    return true;
  }
  return entry.count < MAX_ATTEMPTS;
}

function throttleFail(ip: string) {
  const entry = attempts.get(ip)!;
  entry.count += 1;
}

export interface LoginState {
  error?: string;
}

export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

  if (!email || !password) {
    return { error: "Email dan password wajib diisi." };
  }
  if (!throttleCheck(ip)) {
    return { error: "Terlalu banyak percobaan. Coba lagi dalam 10 menit." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throttleFail(ip);
    return { error: "Email atau password salah." };
  }

  // Verify this auth user is an active admin (§45: only admins can log in)
  const admin = await getAdmin();
  if (!admin) {
    await supabase.auth.signOut();
    throttleFail(ip);
    return { error: "Akun ini tidak memiliki akses admin." };
  }

  attempts.delete(ip);

  // Audit log (§46)
  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "LOGIN",
    entity: "admin",
    entity_id: admin.id,
    ip: ip === "local" ? null : ip,
  });

  const next = hdrs.get("x-next") ?? "/admin";
  redirect(next.startsWith("/admin") ? next : "/admin");
}
