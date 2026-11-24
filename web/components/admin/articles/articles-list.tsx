"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plus,
  Search,
  Edit,
  ExternalLink,
  Trash2,
  FileText,
  Calendar,
  Clock,
  Loader2,
  ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogCloseButton,
} from "@/components/ui/dialog";
import { deleteArticleAction, toggleArticleStatusAction } from "@/app/admin/(dashboard)/articles/actions";
import type { ArticleSummary } from "@/types/database";

interface ArticlesListProps {
  articles: ArticleSummary[];
  searchQuery?: string;
  statusFilter?: string;
}

export default function ArticlesList({
  articles,
  searchQuery = "",
  statusFilter = "all",
}: ArticlesListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState(searchQuery);
  const [status, setStatus] = useState(statusFilter);

  const [deleteTarget, setDeleteTarget] = useState<ArticleSummary | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleFilter = (newSearch: string, newStatus: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (newSearch.trim()) {
      params.set("q", newSearch.trim());
    } else {
      params.delete("q");
    }

    if (newStatus && newStatus !== "all") {
      params.set("status", newStatus);
    } else {
      params.delete("status");
    }

    router.push(`/admin/articles?${params.toString()}`);
  };

  const handleStatusToggle = (article: ArticleSummary) => {
    const nextStatus = article.status === "published" ? "draft" : "published";
    startTransition(async () => {
      const res = await toggleArticleStatusAction(article.id, nextStatus);
      if (res.ok) {
        router.refresh();
      } else {
        alert(res.error || "Gagal mengubah status artikel.");
      }
    });
  };

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    startTransition(async () => {
      const res = await deleteArticleAction(deleteTarget.id);
      if (res.ok) {
        setDeleteTarget(null);
        router.refresh();
      } else {
        setDeleteError(res.error || "Gagal menghapus artikel.");
      }
    });
  };

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return "-";
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
    }).format(new Date(isoString));
  };

  return (
    <div className="space-y-6">
      {/* Header & Add Button */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Kelola Artikel & Tips Karir
          </h1>
          <p className="text-sm text-muted-foreground">
            Publikasikan konten editorial, tips melamar, dan panduan karir di Bali.
          </p>
        </div>

        <Link href="/admin/articles/new">
          <Button className="gap-1.5 shadow-sm">
            <Plus className="h-4 w-4" />
            Tulis Artikel Baru
          </Button>
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Cari artikel berdasarkan judul..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              handleFilter(e.target.value, status);
            }}
            className="pl-9 text-sm"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              handleFilter(search, e.target.value);
            }}
            className="h-10 rounded-xl border border-input bg-background px-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            <option value="all">Semua Status</option>
            <option value="published">Diterbitkan (Published)</option>
            <option value="draft">Draf (Draft)</option>
          </select>
        </div>
      </div>

      {/* Articles Table / Cards */}
      {articles.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 p-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-3">
            <FileText className="h-6 w-6" />
          </div>
          <h3 className="font-heading text-base font-semibold text-foreground">Belum ada artikel</h3>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground max-w-sm">
            {search || status !== "all"
              ? "Tidak ada artikel yang cocok dengan pencarian atau filter yang dipilih."
              : "Mulai buat artikel pertama Anda untuk meningkatkan SEO dan engagement pencari kerja."}
          </p>
          <Link href="/admin/articles/new" className="mt-4">
            <Button size="sm" variant="outline" className="gap-1.5">
              <Plus className="h-4 w-4" />
              Tulis Artikel
            </Button>
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 pl-4 pr-3 sm:pl-6">Artikel</th>
                  <th className="px-3 py-3.5">Kategori</th>
                  <th className="px-3 py-3.5">Status</th>
                  <th className="px-3 py-3.5">Tanggal Terbit</th>
                  <th className="py-3.5 pl-3 pr-4 text-right sm:pr-6">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {articles.map((art) => (
                  <tr key={art.id} className="hover:bg-muted/20 transition-colors">
                    {/* Thumbnail & Title */}
                    <td className="py-4 pl-4 pr-3 sm:pl-6">
                      <div className="flex items-center gap-3">
                        <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted/60">
                          {art.cover_image_url ? (
                            <Image
                              src={art.cover_image_url}
                              alt={art.cover_image_alt || art.title}
                              fill
                              className="object-cover"
                              sizes="64px"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <ImageIcon className="h-5 w-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 max-w-md">
                          <Link
                            href={`/admin/articles/${art.id}/edit`}
                            className="font-medium text-foreground hover:text-primary transition-colors line-clamp-1"
                          >
                            {art.title}
                          </Link>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                            <span>/artikel/{art.slug}</span>
                            <span>•</span>
                            <span className="flex items-center gap-0.5">
                              <Clock className="h-3 w-3" />
                              {art.reading_time_minutes} mnt
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="px-3 py-4 whitespace-nowrap">
                      <Badge variant="secondary" className="font-normal text-xs">
                        {art.category}
                      </Badge>
                    </td>

                    {/* Status Badge */}
                    <td className="px-3 py-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleStatusToggle(art)}
                        disabled={isPending}
                        title="Klik untuk ubah status"
                        className="cursor-pointer"
                      >
                        {art.status === "published" ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 border-emerald-500/30 text-xs">
                            Tayang
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-amber-700 border-amber-500/40 bg-amber-500/10 text-xs">
                            Draf
                          </Badge>
                        )}
                      </button>
                    </td>

                    {/* Date */}
                    <td className="px-3 py-4 text-xs text-muted-foreground whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {art.published_at ? formatDate(art.published_at) : "Belum terbit"}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-4 pl-3 pr-4 text-right text-xs sm:pr-6 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {art.status === "published" && (
                          <Link
                            href={`/artikel/${art.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                            title="Buka Halaman Live"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        )}

                        <Link
                          href={`/admin/articles/${art.id}/edit`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                          title="Edit Artikel"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </Link>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(art)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-destructive/80 hover:bg-destructive/10 hover:text-destructive"
                          title="Hapus Artikel"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)} className="max-w-md">
        <DialogCloseButton onClose={() => setDeleteTarget(null)} />
        <DialogHeader>
          <DialogTitle>
            Hapus Artikel?
          </DialogTitle>
          <DialogDescription>
            Apakah Anda yakin ingin menghapus artikel <strong>&quot;{deleteTarget?.title}&quot;</strong>?
            Tindakan ini tidak dapat dibatalkan.
          </DialogDescription>
        </DialogHeader>

        {deleteError && (
          <p className="text-xs text-destructive bg-destructive/10 p-2.5 rounded-lg mx-5">
            {deleteError}
          </p>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDeleteTarget(null)}
            disabled={isPending}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleDeleteConfirm}
            disabled={isPending}
            className="gap-1.5"
          >
            {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Hapus Sekarang
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
