import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import CompaniesList from "./CompaniesList";

export const metadata: Metadata = {
  title: "Companies — BaliKerja Admin",
  robots: { index: false, follow: false },
};

interface CompaniesPageProps {
  searchParams: Promise<{ q?: string; blacklisted?: string; page?: string }>;
}

const PAGE_SIZE = 25;

/** Company management (spec §31) with blacklist + duplicate-detection context (§56). */
export default async function CompaniesPage({ searchParams }: CompaniesPageProps) {
  await requireAdmin("jobs");

  const { q, blacklisted, page } = await searchParams;
  const currentSearch = q?.trim() ?? "";
  const currentBlacklisted = blacklisted === "true" ? true : blacklisted === "false" ? false : null;
  const currentPage = Math.max(1, parseInt(page || "1", 10) || 1);
  const offset = (currentPage - 1) * PAGE_SIZE;

  let query = supabaseAdmin
    .from("companies")
    .select("id, name, logo_url, website, instagram, contact_email, contact_phone, is_blacklisted, created_at", { count: "exact" })
    .order("name", { ascending: true })
    .range(offset, offset + PAGE_SIZE - 1);

  if (currentSearch) {
    const term = `%${currentSearch}%`;
    query = query.or(`name.ilike.${term},contact_email.ilike.${term},contact_phone.ilike.${term}`);
  }
  if (currentBlacklisted !== null) {
    query = query.eq("is_blacklisted", currentBlacklisted);
  }

  const { data, count, error } = await query;
  if (error) throw new Error(`COMPANIES_FAILED: ${error.message}`);

  const rows = (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    logoUrl: c.logo_url,
    website: c.website,
    instagram: c.instagram,
    contactEmail: c.contact_email,
    contactPhone: c.contact_phone,
    isBlacklisted: c.is_blacklisted,
    createdAt: c.created_at,
  }));

  const { count: blacklistCount } = await supabaseAdmin
    .from("companies")
    .select("id", { count: "exact", head: true })
    .eq("is_blacklisted", true);

  const total = count ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE) || 1;

  return (
    <AdminDashboardLayout>
      <CompaniesList
        companies={rows}
        totalCount={total}
        currentPage={currentPage}
        totalPages={totalPages}
        currentSearch={currentSearch}
        currentBlacklisted={currentBlacklisted}
        blacklistCount={blacklistCount ?? 0}
      />
    </AdminDashboardLayout>
  );
}
