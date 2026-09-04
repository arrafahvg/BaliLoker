import type { Metadata } from "next";
import AdminDashboardLayout from "../../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import TranslationsList from "./TranslationsList";

export const metadata: Metadata = {
  title: "CMS Translations — BaliKerja Admin",
  robots: { index: false, follow: false },
};

interface TranslationsPageProps {
  searchParams: Promise<{ q?: string; ns?: string; page?: string }>;
}

const PAGE_SIZE = 25;

/** Bilingual string management (spec §38): namespace.key → value_id / value_en. */
export default async function TranslationsPage({ searchParams }: TranslationsPageProps) {
  await requireAdmin("cms");

  const { q, ns, page } = await searchParams;
  const currentSearch = q?.trim() ?? "";
  const currentNs = ns?.trim() ?? "";
  const currentPage = Math.max(1, parseInt(page || "1", 10) || 1);
  const offset = (currentPage - 1) * PAGE_SIZE;

  let query = supabaseAdmin
    .from("translations")
    .select("id, namespace, key, value_id, value_en", { count: "exact" })
    .order("namespace", { ascending: true })
    .order("key", { ascending: true })
    .range(offset, offset + PAGE_SIZE - 1);

  if (currentNs) {
    query = query.eq("namespace", currentNs);
  }
  if (currentSearch) {
    const term = `%${currentSearch}%`;
    query = query.or(`key.ilike.${term},value_id.ilike.${term},value_en.ilike.${term}`);
  }

  const { data, count, error } = await query;
  if (error) throw new Error(`TRANSLATIONS_FAILED: ${error.message}`);

  const rows = (data ?? []).map((t) => ({
    id: t.id,
    namespace: t.namespace,
    key: t.key,
    valueId: t.value_id,
    valueEn: t.value_en,
  }));

  const { data: nsRows } = await supabaseAdmin.from("translations").select("namespace");
  const namespaces = [...new Set((nsRows ?? []).map((r) => r.namespace))].sort();

  const total = count ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE) || 1;

  return (
    <AdminDashboardLayout>
      <TranslationsList
        translations={rows}
        namespaces={namespaces}
        totalCount={total}
        currentPage={currentPage}
        totalPages={totalPages}
        currentSearch={currentSearch}
        currentNs={currentNs}
      />
    </AdminDashboardLayout>
  );
}
