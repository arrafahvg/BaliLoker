"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Eye, Send, Loader2, Sparkles, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ARTICLE_CATEGORIES, slugify, calculateReadingTime } from "@/lib/articles/slug";
import { saveArticleAction } from "@/app/admin/(dashboard)/articles/actions";
import TiptapEditor from "./tiptap-editor";
import CoverImageUploader from "./cover-image-uploader";
import ArticlePreviewModal from "./article-preview-modal";
import type { Article } from "@/types/database";

interface ArticleFormProps {
  initialData?: Article | null;
}

export default function ArticleForm({ initialData }: ArticleFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState(initialData?.title || "");
  const [slug, setSlug] = useState(initialData?.slug || "");
  const [isCustomSlug, setIsCustomSlug] = useState(Boolean(initialData?.slug));
  const [category, setCategory] = useState(initialData?.category || "Tips Karir");
  const [authorName, setAuthorName] = useState(initialData?.author_name || "Tim BaliKerja");
  const [excerpt, setExcerpt] = useState(initialData?.excerpt || "");
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(initialData?.cover_image_url || null);
  const [coverImageAlt, setCoverImageAlt] = useState<string | null>(initialData?.cover_image_alt || null);
  const [contentHtml, setContentHtml] = useState(initialData?.content_html || "");
  const [contentJson, setContentJson] = useState<Record<string, unknown> | null>(
    (initialData?.content_json as Record<string, unknown>) || null
  );
  const [seoTitle, setSeoTitle] = useState(initialData?.seo_title || "");
  const [seoDescription, setSeoDescription] = useState(initialData?.seo_description || "");
  const [status, setStatus] = useState<"draft" | "published">(initialData?.status || "draft");

  const [previewOpen, setPreviewOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Auto-update slug when title changes unless custom slug was explicitly edited
  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!isCustomSlug) {
      setSlug(slugify(val));
    }
  };

  const handleSlugChange = (val: string) => {
    setIsCustomSlug(true);
    setSlug(slugify(val));
  };

  const readingTime = calculateReadingTime(contentHtml);

  const handleSubmit = (targetStatus: "draft" | "published") => {
    setErrorMessage(null);

    if (!title.trim()) {
      setErrorMessage("Judul artikel tidak boleh kosong.");
      return;
    }

    const finalSlug = slugify(slug || title);
    if (!finalSlug) {
      setErrorMessage("Slug artikel tidak valid.");
      return;
    }

    startTransition(async () => {
      const res = await saveArticleAction({
        id: initialData?.id,
        title: title.trim(),
        slug: finalSlug,
        excerpt: excerpt.trim() || undefined,
        content_html: contentHtml,
        content_json: contentJson ?? undefined,
        cover_image_url: coverImageUrl,
        cover_image_alt: coverImageAlt,
        category,
        author_name: authorName.trim() || "Tim BaliKerja",
        reading_time_minutes: readingTime,
        status: targetStatus,
        seo_title: seoTitle.trim() || undefined,
        seo_description: seoDescription.trim() || undefined,
      });

      if (!res.ok) {
        setErrorMessage(res.error || "Gagal menyimpan artikel.");
        return;
      }

      setStatus(targetStatus);
      router.push("/admin/articles");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/articles"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {initialData ? "Edit Artikel" : "Tulis Artikel Baru"}
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Status saat ini:{" "}
              <span
                className={`font-semibold ${
                  status === "published" ? "text-emerald-600" : "text-amber-600"
                }`}
              >
                {status === "published" ? "Diterbitkan (Published)" : "Draf (Draft)"}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPreviewOpen(true)}
            disabled={isPending}
            className="gap-1.5"
          >
            <Eye className="h-4 w-4" />
            Pratinjau
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => handleSubmit("draft")}
            disabled={isPending}
            className="gap-1.5"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Simpan Draf
          </Button>

          {status === "published" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleSubmit("draft")}
              disabled={isPending}
              className="gap-1.5 border-amber-500/40 text-amber-700 hover:bg-amber-50"
            >
              Tarik dari Publikasi
            </Button>
          ) : (
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={() => handleSubmit("published")}
              disabled={isPending}
              className="gap-1.5"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Terbitkan Sekarang
            </Button>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Grid: Editor on Left, Metadata Panel on Right */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content Area */}
        <div className="space-y-6 lg:col-span-2">
          {/* Title & Slug */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">Judul Artikel *</Label>
              <Input
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Contoh: Tips Sukses Menghadapi Interview Kerja di Hotel Bali"
                className="text-base font-medium h-11"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">URL Slug</Label>
                <button
                  type="button"
                  onClick={() => setIsCustomSlug((v) => !v)}
                  className="text-xs text-primary hover:underline"
                >
                  {isCustomSlug ? "Otomatis dari Judul" : "Ubah Manual"}
                </button>
              </div>
              <div className="flex items-center rounded-xl border border-input bg-muted/30 px-3 text-xs sm:text-sm text-muted-foreground">
                <span className="shrink-0 select-none">/artikel/</span>
                <input
                  type="text"
                  value={slug}
                  disabled={!isCustomSlug}
                  onChange={(e) => handleSlugChange(e.target.value)}
                  placeholder="slug-artikel"
                  className="w-full bg-transparent py-2.5 font-mono text-foreground focus:outline-none disabled:opacity-75"
                />
              </div>
            </div>
          </div>

          {/* Tiptap Rich Text Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-semibold">Isi Artikel *</Label>
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Estimasi baca: ~{readingTime} menit
              </span>
            </div>
            <TiptapEditor
              initialContent={contentHtml}
              onChange={(html, json) => {
                setContentHtml(html);
                setContentJson(json);
              }}
            />
          </div>

          {/* Excerpt */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-2">
            <Label className="text-sm font-semibold">Ringkasan Artikel (Excerpt)</Label>
            <p className="text-xs text-muted-foreground">
              Muncul di kartu artikel halaman depan dan ringkasan pencarian.
            </p>
            <textarea
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              rows={3}
              placeholder="Tulis ringkasan singkat dalam 1-2 kalimat..."
              className="w-full rounded-xl border border-input bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
          </div>
        </div>

        {/* Sidebar / Metadata Panel */}
        <div className="space-y-6">
          {/* Cover Image */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <CoverImageUploader
              value={coverImageUrl}
              altText={coverImageAlt}
              onChange={(url, alt) => {
                setCoverImageUrl(url);
                setCoverImageAlt(alt);
              }}
            />
          </div>

          {/* Categorization & Metadata */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
            <h3 className="font-heading text-sm font-bold text-foreground">Pengaturan Publikasi</h3>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Kategori</Label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40"
              >
                {ARTICLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Nama Penulis</Label>
              <Input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Tim BaliKerja"
                className="text-sm"
              />
            </div>
          </div>

          {/* SEO Metadata */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
            <h3 className="font-heading text-sm font-bold text-foreground">Optimasi SEO & Sosial</h3>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <Label className="text-xs font-medium">Custom SEO Title</Label>
                <span
                  className={
                    seoTitle.length > 60 ? "text-amber-600 font-semibold" : "text-muted-foreground"
                  }
                >
                  {seoTitle.length}/60
                </span>
              </div>
              <Input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder={title ? `${title} | BaliKerja` : "Judul SEO spesifik"}
                className="text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <Label className="text-xs font-medium">Custom SEO Description</Label>
                <span
                  className={
                    seoDescription.length > 160
                      ? "text-amber-600 font-semibold"
                      : "text-muted-foreground"
                  }
                >
                  {seoDescription.length}/160
                </span>
              </div>
              <textarea
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                rows={3}
                placeholder={excerpt || "Deskripsi untuk mesin pencari Google..."}
                className="w-full rounded-xl border border-input bg-background p-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-ring/40"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      <ArticlePreviewModal
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={title}
        category={category}
        authorName={authorName}
        readingTimeMinutes={readingTime}
        coverImageUrl={coverImageUrl}
        coverImageAlt={coverImageAlt}
        contentHtml={contentHtml}
        excerpt={excerpt}
      />
    </div>
  );
}
