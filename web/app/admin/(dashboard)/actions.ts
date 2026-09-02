"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getAdmin } from "@/lib/admin-auth";

/** Admin logout (§46 audit). */
export async function logout(): Promise<void> {
  const admin = await getAdmin();

  if (admin) {
    await supabaseAdmin.from("audit_logs").insert({
      admin_id: admin.id,
      action: "LOGOUT",
      entity: "admin",
      entity_id: admin.id,
    });
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}
