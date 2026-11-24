import "server-only";

import { cache } from "react";
import { createPublicReadClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Article, ArticleSummary } from "@/types/database";

export const ARTICLE_SUMMARY_COLUMNS =
  "id, title, slug, excerpt, cover_image_url, cover_image_alt, category, author_name, reading_time_minutes, status, seo_title, seo_description, published_at, created_at, updated_at";

/**
 * Fetches published articles for public listing (/artikel).
 * Lean payload: strictly selects summary columns (never loads heavy content_html / content_json).
 */
export async function getPublishedArticles(options?: {
  category?: string;
  limit?: number;
  offset?: number;
}): Promise<{ articles: ArticleSummary[]; total: number }> {
  const supabase = createPublicReadClient();

  let query = supabase
    .from("articles")
    .select(ARTICLE_SUMMARY_COLUMNS, { count: "exact" })
    .eq("status", "published")
    .order("published_at", { ascending: false });

  if (options?.category && options.category !== "Semua") {
    query = query.eq("category", options.category);
  }

  if (typeof options?.offset === "number" && typeof options?.limit === "number") {
    query = query.range(options.offset, options.offset + options.limit - 1);
  } else if (typeof options?.limit === "number") {
    query = query.limit(options.limit);
  }

  const { data, count, error } = await query;

  if (error || !data) {
    return { articles: [], total: 0 };
  }

  return {
    articles: data as unknown as ArticleSummary[],
    total: count ?? data.length,
  };
}

/**
 * Fetches single published article by slug with full content_html for /artikel/[slug].
 * Wrapped in React cache() so generateMetadata and page render collapse into 1 database query.
 */
async function fetchArticleBySlug(slug: string): Promise<Article | null> {
  const supabase = createPublicReadClient();

  const { data, error } = await supabase
    .from("articles")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error || !data) return null;
  return data as unknown as Article;
}

export const getArticleBySlug = cache(fetchArticleBySlug);

/**
 * Fetches related articles in the same category.
 * Lean payload: summary columns only, up to `limit` items, excluding current article.
 */
export async function getRelatedArticles(
  currentSlug: string,
  category: string,
  limit = 3
): Promise<ArticleSummary[]> {
  const supabase = createPublicReadClient();

  const { data, error } = await supabase
    .from("articles")
    .select(ARTICLE_SUMMARY_COLUMNS)
    .eq("status", "published")
    .eq("category", category)
    .neq("slug", currentSlug)
    .order("published_at", { ascending: false })
    .limit(limit);

  if (error || !data) return [];
  return data as unknown as ArticleSummary[];
}

/**
 * Fetches slugs and updated_at for all published articles.
 * Used by generateStaticParams and sitemap.ts.
 */
export async function getPublishedArticleSlugs(): Promise<
  { slug: string; updated_at: string | null }[]
> {
  const supabase = createPublicReadClient();

  const { data, error } = await supabase
    .from("articles")
    .select("slug, updated_at")
    .eq("status", "published")
    .order("published_at", { ascending: false });

  if (error || !data) return [];
  return data as { slug: string; updated_at: string | null }[];
}

/**
 * Admin: fetches articles for /admin/articles list with optional search and status filter.
 * Uses supabaseAdmin so both draft and published rows are returned.
 * Lean payload: selects summary columns only.
 */
export async function getAdminArticles(options?: {
  search?: string;
  status?: string;
}): Promise<ArticleSummary[]> {
  let query = supabaseAdmin
    .from("articles")
    .select(ARTICLE_SUMMARY_COLUMNS)
    .order("created_at", { ascending: false });

  if (options?.status && options.status !== "all") {
    query = query.eq("status", options.status);
  }

  if (options?.search && options.search.trim()) {
    query = query.ilike("title", `%${options.search.trim()}%`);
  }

  const { data, error } = await query;
  if (error || !data) return [];
  return data as unknown as ArticleSummary[];
}

/**
 * Admin: fetches a single article by ID for editing.
 */
export async function getAdminArticleById(id: string): Promise<Article | null> {
  const { data, error } = await supabaseAdmin
    .from("articles")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  return data as unknown as Article;
}
