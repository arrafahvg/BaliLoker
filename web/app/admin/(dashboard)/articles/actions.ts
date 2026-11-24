"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { fastSanitizeHtml } from "@/lib/articles/sanitize";
import { calculateReadingTime, slugify } from "@/lib/articles/slug";
import type { Article, ArticleStatus } from "@/types/database";

export interface SaveArticleInput {
  id?: string;
  title: string;
  slug: string;
  excerpt?: string;
  content_html: string;
  content_json?: Record<string, unknown> | null;
  cover_image_url?: string | null;
  cover_image_alt?: string | null;
  category: string;
  author_name: string;
  reading_time_minutes?: number;
  status: ArticleStatus;
  seo_title?: string;
  seo_description?: string;
}

export interface SaveArticleResult {
  ok: boolean;
  articleId?: string;
  slug?: string;
  error?: string;
}

/**
 * Server Action: Save article (create or update).
 * Fast CPU profile (<1ms): uses fastSanitizeHtml instead of heavy DOM libraries.
 * Revalidates R2 cache paths when published or updated.
 */
export async function saveArticleAction(
  input: SaveArticleInput
): Promise<SaveArticleResult> {
  const admin = await requireAdmin("cms");

  const title = input.title?.trim();
  if (!title) {
    return { ok: false, error: "Judul artikel wajib diisi." };
  }

  const slug = slugify(input.slug || title);
  if (!slug) {
    return { ok: false, error: "Slug artikel tidak valid." };
  }

  // Check slug uniqueness
  let slugCheckQuery = supabaseAdmin
    .from("articles")
    .select("id")
    .eq("slug", slug);

  if (input.id) {
    slugCheckQuery = slugCheckQuery.neq("id", input.id);
  }

  const { data: existingSlug } = await slugCheckQuery.maybeSingle();
  if (existingSlug) {
    return {
      ok: false,
      error: `Slug "${slug}" sudah digunakan oleh artikel lain. Silakan gunakan slug yang berbeda.`,
    };
  }

  // Fast zero-dependency server-side sanitization (< 0.2ms CPU)
  const cleanHtml = fastSanitizeHtml(input.content_html || "");
  const readingTime =
    input.reading_time_minutes && input.reading_time_minutes > 0
      ? input.reading_time_minutes
      : calculateReadingTime(cleanHtml);

  const isPublishing = input.status === "published";

  if (input.id) {
    // Fetch existing article to preserve published_at if already set
    const { data: existing } = await supabaseAdmin
      .from("articles")
      .select("id, status, published_at")
      .eq("id", input.id)
      .maybeSingle();

    if (!existing) {
      return { ok: false, error: "Artikel tidak ditemukan." };
    }

    const publishedAt =
      isPublishing
        ? existing.published_at || new Date().toISOString()
        : existing.published_at; // keep history or leave null

    const updatePayload: Partial<Article> = {
      title,
      slug,
      excerpt: input.excerpt?.trim() || null,
      content_html: cleanHtml,
      content_json: input.content_json ?? null,
      cover_image_url: input.cover_image_url || null,
      cover_image_alt: input.cover_image_alt?.trim() || null,
      category: input.category || "Tips Karir",
      author_name: input.author_name?.trim() || "Tim BaliKerja",
      reading_time_minutes: readingTime,
      status: input.status,
      seo_title: input.seo_title?.trim() || null,
      seo_description: input.seo_description?.trim() || null,
      published_at: publishedAt,
      updated_at: new Date().toISOString(),
    };

    const { data: updated, error: updateError } = await supabaseAdmin
      .from("articles")
      .update(updatePayload)
      .eq("id", input.id)
      .select("id, slug")
      .single();

    if (updateError || !updated) {
      return { ok: false, error: updateError?.message || "Gagal memperbarui artikel." };
    }

    // Log audit
    await supabaseAdmin.from("audit_logs").insert({
      admin_id: admin.id,
      action: "EDIT_ARTICLE",
      entity: "article",
      entity_id: updated.id,
      previous_value: { status: existing.status },
      new_value: { title, slug, status: input.status },
    });

    // Revalidate public cache
    revalidatePath("/artikel");
    revalidatePath(`/artikel/${slug}`);
    revalidatePath("/sitemap.xml");
    revalidatePath("/admin/articles");

    return { ok: true, articleId: updated.id, slug: updated.slug };
  } else {
    // Create new article
    const insertPayload = {
      title,
      slug,
      excerpt: input.excerpt?.trim() || null,
      content_html: cleanHtml,
      content_json: input.content_json ?? null,
      cover_image_url: input.cover_image_url || null,
      cover_image_alt: input.cover_image_alt?.trim() || null,
      category: input.category || "Tips Karir",
      author_name: input.author_name?.trim() || "Tim BaliKerja",
      reading_time_minutes: readingTime,
      status: input.status,
      seo_title: input.seo_title?.trim() || null,
      seo_description: input.seo_description?.trim() || null,
      published_at: isPublishing ? new Date().toISOString() : null,
    };

    const { data: created, error: createError } = await supabaseAdmin
      .from("articles")
      .insert(insertPayload)
      .select("id, slug")
      .single();

    if (createError || !created) {
      return { ok: false, error: createError?.message || "Gagal menyimpan artikel baru." };
    }

    // Log audit
    await supabaseAdmin.from("audit_logs").insert({
      admin_id: admin.id,
      action: "CREATE_ARTICLE",
      entity: "article",
      entity_id: created.id,
      new_value: { title, slug, status: input.status },
    });

    // Revalidate public cache
    revalidatePath("/artikel");
    revalidatePath(`/artikel/${slug}`);
    revalidatePath("/sitemap.xml");
    revalidatePath("/admin/articles");

    return { ok: true, articleId: created.id, slug: created.slug };
  }
}

/**
 * Server Action: Delete article.
 */
export async function deleteArticleAction(id: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin("cms");

  const { data: article } = await supabaseAdmin
    .from("articles")
    .select("id, title, slug")
    .eq("id", id)
    .maybeSingle();

  if (!article) {
    return { ok: false, error: "Artikel tidak ditemukan." };
  }

  const { error: deleteError } = await supabaseAdmin
    .from("articles")
    .delete()
    .eq("id", id);

  if (deleteError) {
    return { ok: false, error: deleteError.message };
  }

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "DELETE_ARTICLE",
    entity: "article",
    entity_id: id,
    previous_value: { title: article.title, slug: article.slug },
  });

  revalidatePath("/artikel");
  revalidatePath(`/artikel/${article.slug}`);
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/articles");

  return { ok: true };
}

/**
 * Server Action: Quick toggle published/draft.
 */
export async function toggleArticleStatusAction(
  id: string,
  targetStatus: ArticleStatus
): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin("cms");

  const { data: article } = await supabaseAdmin
    .from("articles")
    .select("id, slug, published_at")
    .eq("id", id)
    .maybeSingle();

  if (!article) {
    return { ok: false, error: "Artikel tidak ditemukan." };
  }

  const publishedAt =
    targetStatus === "published"
      ? article.published_at || new Date().toISOString()
      : article.published_at;

  const { error } = await supabaseAdmin
    .from("articles")
    .update({
      status: targetStatus,
      published_at: publishedAt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    return { ok: false, error: error.message };
  }

  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id,
    action: "EDIT_ARTICLE",
    entity: "article",
    entity_id: id,
    new_value: { status: targetStatus },
  });

  revalidatePath("/artikel");
  revalidatePath(`/artikel/${article.slug}`);
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/articles");

  return { ok: true };
}
