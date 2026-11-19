"use client";

import { useState, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  MessageSquareQuote,
  Plus,
  Edit2,
  Trash2,
  Star,
  Check,
  AlertCircle,
  Loader2,
  Upload,
  User,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import PageHeader from "@/components/layout/page-header";
import { cn } from "@/lib/utils";
import type { TestimonialRow, TestimonialTag } from "@/types/database";
import {
  createTestimonialAction,
  updateTestimonialAction,
  deleteTestimonialAction,
  toggleTestimonialActiveAction,
  type TestimonialResult,
} from "../../actions";

interface TestimonialsListProps {
  testimonials: TestimonialRow[];
}

type ModalMode = { type: "create" } | { type: "edit"; item: TestimonialRow } | null;

export default function TestimonialsList({ testimonials }: TestimonialsListProps) {
  const router = useRouter();
  const [modal, setModal] = useState<ModalMode>(null);
  const [deleteTarget, setDeleteTarget] = useState<TestimonialRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [tagFilter, setTagFilter] = useState<"all" | TestimonialTag>("all");

  // Form draft state for live preview inside modal
  const [draft, setDraft] = useState({
    name: "",
    roleId: "",
    roleEn: "",
    company: "",
    avatarUrl: "",
    rating: 5,
    tag: "seeker" as TestimonialTag,
    contentId: "",
    contentEn: "",
    isActive: true,
    displayOrder: 0,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [previewTab, setPreviewTab] = useState<"id" | "en">("id");

  const openModal = (mode: ModalMode) => {
    if (mode?.type === "edit") {
      setDraft({
        name: mode.item.name,
        roleId: mode.item.role_id,
        roleEn: mode.item.role_en || "",
        company: mode.item.company || "",
        avatarUrl: mode.item.avatar_url || "",
        rating: mode.item.rating || 5,
        tag: mode.item.tag || "seeker",
        contentId: mode.item.content_id,
        contentEn: mode.item.content_en || "",
        isActive: mode.item.is_active,
        displayOrder: mode.item.display_order || 0,
      });
    } else {
      setDraft({
        name: "",
        roleId: "",
        roleEn: "",
        company: "",
        avatarUrl: "",
        rating: 5,
        tag: "seeker",
        contentId: "",
        contentEn: "",
        isActive: true,
        displayOrder: testimonials.length + 1,
      });
    }
    setModal(mode);
    setNotice(null);
  };

  const closeModal = () => {
    if (busy) return;
    setModal(null);
  };

  const handleFileUpload = async (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setNotice({ type: "error", message: "Format gambar harus JPG, PNG, atau WebP." });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setNotice({ type: "error", message: "Ukuran gambar maksimal 2 MB." });
      return;
    }

    setUploading(true);
    const body = new FormData();
    body.append("file", file);
    body.append("bucket", "logos");

    try {
      const res = await fetch("/api/upload", { method: "POST", body });
      const data = (await res.json()) as { url?: string; error?: string };
      if (res.ok && data.url) {
        setDraft((prev) => ({ ...prev, avatarUrl: data.url! }));
        setNotice({ type: "success", message: "Foto avatar berhasil diunggah." });
      } else {
        setNotice({ type: "error", message: data.error || "Gagal mengunggah foto avatar." });
      }
    } catch {
      setNotice({ type: "error", message: "Terjadi kesalahan koneksi saat mengunggah." });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);

    const formData = new FormData(e.currentTarget);
    formData.set("rating", String(draft.rating));
    formData.set("tag", draft.tag);
    formData.set("avatarUrl", draft.avatarUrl);
    if (draft.isActive) {
      formData.set("isActive", "on");
    } else {
      formData.delete("isActive");
    }

    let res: TestimonialResult;
    if (modal?.type === "edit") {
      formData.set("id", modal.item.id);
      res = await updateTestimonialAction({}, formData);
    } else {
      res = await createTestimonialAction({}, formData);
    }

    setBusy(false);
    if (res.error) {
      setNotice({ type: "error", message: res.error });
    } else {
      setNotice({ type: "success", message: res.success || "Berhasil disimpan." });
      setModal(null);
      startTransition(() => {
        router.refresh();
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    const formData = new FormData();
    formData.set("id", deleteTarget.id);
    const res = await deleteTestimonialAction({}, formData);
    setBusy(false);
    setDeleteTarget(null);
    if (res.error) {
      setNotice({ type: "error", message: res.error });
    } else {
      setNotice({ type: "success", message: res.success || "Testimoni dihapus." });
      startTransition(() => {
        router.refresh();
      });
    }
  };

  const handleToggleActive = async (item: TestimonialRow) => {
    setBusy(true);
    const res = await toggleTestimonialActiveAction(item.id, !item.is_active);
    setBusy(false);
    if (res.error) {
      setNotice({ type: "error", message: res.error });
    } else {
      setNotice({ type: "success", message: res.success || "Status berhasil diubah." });
      startTransition(() => {
        router.refresh();
      });
    }
  };

  // Filtered rows
  const filteredRows = testimonials.filter((item) => {
    if (tagFilter !== "all" && item.tag !== tagFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchRole = item.role_id.toLowerCase().includes(q) || item.role_en.toLowerCase().includes(q);
      const matchCompany = item.company?.toLowerCase().includes(q) || false;
      const matchContent = item.content_id.toLowerCase().includes(q) || item.content_en.toLowerCase().includes(q);
      if (!matchName && !matchRole && !matchCompany && !matchContent) return false;
    }
    return true;
  });

  const totalCount = testimonials.length;
  const activeCount = testimonials.filter((t) => t.is_active).length;
  const seekerCount = testimonials.filter((t) => t.tag === "seeker").length;
  const employerCount = testimonials.filter((t) => t.tag === "employer").length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="CMS Testimoni"
        subtitle="Kelola ulasan, testimoni pencari kerja dan pemberi kerja untuk ditampilkan di halaman utama (bilingual ID/EN)."
      >
        <Button onClick={() => openModal({ type: "create" })} className="gap-2">
          <Plus className="h-4 w-4" />
          Tambah Testimoni
        </Button>
      </PageHeader>

      {/* Global Notice Alert */}
      {notice && (
        <div
          className={cn(
            "flex items-center gap-3 rounded-xl border p-4 text-sm font-medium",
            notice.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-300"
          )}
        >
          {notice.type === "success" ? (
            <Check className="h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
          )}
          <span>{notice.message}</span>
        </div>
      )}

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground font-medium">Total Testimoni</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{totalCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground font-medium">Aktif Ditayangkan</p>
          <p className="mt-1 font-heading text-2xl font-bold text-emerald-600">{activeCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground font-medium">Pencari Kerja</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{seekerCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground font-medium">Pemberi Kerja</p>
          <p className="mt-1 font-heading text-2xl font-bold text-foreground">{employerCount}</p>
        </Card>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Input
            placeholder="Cari nama, posisi, perusahaan, atau isi..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:w-80"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant={tagFilter === "all" ? "default" : "outline"}
            onClick={() => setTagFilter("all")}
          >
            Semua ({testimonials.length})
          </Button>
          <Button
            size="sm"
            variant={tagFilter === "seeker" ? "default" : "outline"}
            onClick={() => setTagFilter("seeker")}
            className="gap-1.5"
          >
            <User className="h-3.5 w-3.5" />
            Pencari Kerja ({seekerCount})
          </Button>
          <Button
            size="sm"
            variant={tagFilter === "employer" ? "default" : "outline"}
            onClick={() => setTagFilter("employer")}
            className="gap-1.5"
          >
            <Building2 className="h-3.5 w-3.5" />
            Pemberi Kerja ({employerCount})
          </Button>
        </div>
      </div>

      {/* Testimonials Grid / List */}
      {filteredRows.length === 0 ? (
        <Card className="p-12 text-center">
          <MessageSquareQuote className="mx-auto h-12 w-12 text-muted-foreground/40" />
          <h3 className="mt-4 font-heading text-lg font-semibold text-foreground">Tidak Ada Testimoni</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {searchQuery || tagFilter !== "all"
              ? "Tidak ditemukan testimoni yang cocok dengan kriteria filter."
              : "Belum ada data testimoni. Klik 'Tambah Testimoni' untuk membuat testimoni baru."}
          </p>
          <Button onClick={() => openModal({ type: "create" })} className="mt-5 gap-2">
            <Plus className="h-4 w-4" />
            Tambah Testimoni Pertama
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRows.map((item) => {
            const initials = item.name
              .split(" ")
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase())
              .join("");

            return (
              <Card
                key={item.id}
                className={cn(
                  "relative flex flex-col justify-between border transition-all",
                  item.is_active ? "border-border shadow-sm" : "border-dashed border-border/60 bg-muted/20 opacity-80"
                )}
              >
                <CardContent className="p-5">
                  {/* Card Header: Tag, Rating & Active Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase",
                          item.tag === "employer"
                            ? "border border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                            : "border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        )}
                      >
                        {item.tag === "employer" ? "Pemberi Kerja" : "Pencari Kerja"}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: item.rating }, (_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        ))}
                      </div>
                    </div>
                    <Badge variant={item.is_active ? "default" : "outline"} className="text-xs">
                      {item.is_active ? "Aktif" : "Nonaktif"}
                    </Badge>
                  </div>

                  {/* Quote Snippet */}
                  <div className="mt-3.5 space-y-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Bahasa Indonesia:
                      </span>
                      <p className="mt-0.5 line-clamp-3 text-sm italic text-foreground/90">
                        &ldquo;{item.content_id}&rdquo;
                      </p>
                    </div>
                    {item.content_en && (
                      <div className="border-t border-border/40 pt-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          English:
                        </span>
                        <p className="mt-0.5 line-clamp-2 text-xs italic text-muted-foreground">
                          &ldquo;{item.content_en}&rdquo;
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Author Meta */}
                  <div className="mt-5 flex items-center gap-3 border-t border-border/50 pt-3">
                    {item.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.avatar_url}
                        alt={item.name}
                        className="h-10 w-10 shrink-0 rounded-full object-cover border border-border"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-gradient-to-br from-primary/20 to-primary/5 font-heading text-xs font-bold text-primary">
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-heading text-sm font-bold text-foreground">{item.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{item.role_id}</p>
                      {item.company && (
                        <p className="flex items-center gap-1 truncate text-xs font-medium text-primary">
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          <span className="truncate">{item.company}</span>
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] font-mono text-muted-foreground">Urutan: #{item.display_order}</span>
                    </div>
                  </div>
                </CardContent>

                {/* Card Actions Footer */}
                <div className="flex items-center justify-between border-t border-border/60 bg-muted/10 px-4 py-2.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleToggleActive(item)}
                    disabled={busy}
                    className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                  >
                    {item.is_active ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> Sembunyikan
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" /> Tampilkan
                      </>
                    )}
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openModal({ type: "edit", item })}
                      disabled={busy}
                      className="h-8 gap-1 text-xs"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleteTarget(item)}
                      disabled={busy}
                      className="h-8 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal Dialog */}
      <Dialog open={modal !== null} onOpenChange={(open) => !open && closeModal()} className="sm:max-w-2xl">
        <DialogCloseButton onClose={closeModal} />
        <div className="space-y-4">
          <div>
            <h3 className="font-heading text-lg font-bold text-foreground">
              {modal?.type === "edit" ? "Edit Testimoni" : "Tambah Testimoni Baru"}
            </h3>
            <p className="text-xs text-muted-foreground">
              Testimoni yang aktif akan langsung muncul pada carousel beranda dengan dukungan multi-bahasa.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-foreground">
                  Nama Lengkap <span className="text-destructive">*</span>
                </label>
                <Input
                  name="name"
                  required
                  placeholder="Contoh: Kadek Arya"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Nama Usaha / Perusahaan (Opsional)</label>
                <Input
                  name="company"
                  placeholder="Contoh: Revolver Espresso"
                  value={draft.company}
                  onChange={(e) => setDraft({ ...draft, company: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-foreground">
                  Posisi / Peran (Bahasa Indonesia) <span className="text-destructive">*</span>
                </label>
                <Input
                  name="roleId"
                  required
                  placeholder="Contoh: Barista di Canggu"
                  value={draft.roleId}
                  onChange={(e) => setDraft({ ...draft, roleId: e.target.value })}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-foreground">Posisi / Peran (English)</label>
                <Input
                  name="roleEn"
                  placeholder="Contoh: Barista in Canggu"
                  value={draft.roleEn}
                  onChange={(e) => setDraft({ ...draft, roleEn: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Kategori</label>
                <select
                  value={draft.tag}
                  onChange={(e) => setDraft({ ...draft, tag: e.target.value as TestimonialTag })}
                  className="mt-1 flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="seeker">Pencari Kerja (Job Seeker)</option>
                  <option value="employer">Pemberi Kerja (Employer)</option>
                  <option value="general">Umum (General)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Rating Bintang</label>
                <div className="mt-1.5 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setDraft({ ...draft, rating: star })}
                      className="p-1 hover:scale-110 transition-transform"
                    >
                      <Star
                        className={cn(
                          "h-5 w-5",
                          star <= draft.rating
                            ? "fill-amber-400 text-amber-400"
                            : "fill-muted text-muted"
                        )}
                      />
                    </button>
                  ))}
                  <span className="ml-1.5 text-xs font-semibold text-foreground">{draft.rating} / 5</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Nomor Urutan Tampil</label>
                <Input
                  name="displayOrder"
                  type="number"
                  min="0"
                  value={draft.displayOrder}
                  onChange={(e) => setDraft({ ...draft, displayOrder: parseInt(e.target.value, 10) || 0 })}
                  className="mt-1"
                />
              </div>
            </div>

            {/* Avatar URL & Upload */}
            <div>
              <label className="text-xs font-semibold text-foreground">Foto Avatar (Opsional)</label>
              <div className="mt-1 flex items-center gap-2">
                <Input
                  placeholder="https://... atau klik Upload"
                  value={draft.avatarUrl}
                  onChange={(e) => setDraft({ ...draft, avatarUrl: e.target.value })}
                  className="flex-1"
                />
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f);
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="gap-1.5"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  Unggah
                </Button>
              </div>
            </div>

            {/* Bilingual Quote Inputs */}
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-foreground">
                  Isi Testimoni (Bahasa Indonesia) <span className="text-destructive">*</span>
                </label>
                <textarea
                  name="contentId"
                  required
                  rows={3}
                  placeholder="Tuliskan testimoni atau cerita pengalaman dalam Bahasa Indonesia..."
                  value={draft.contentId}
                  onChange={(e) => setDraft({ ...draft, contentId: e.target.value })}
                  className="mt-1 flex w-full rounded-md border border-input bg-background p-3 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">
                  Isi Testimoni (English) <span className="text-muted-foreground font-normal">(Opsional)</span>
                </label>
                <textarea
                  name="contentEn"
                  rows={3}
                  placeholder="Write the testimonial in English (falls back to Indonesian if empty)..."
                  value={draft.contentEn}
                  onChange={(e) => setDraft({ ...draft, contentEn: e.target.value })}
                  className="mt-1 flex w-full rounded-md border border-input bg-background p-3 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
            </div>

            {/* Active Toggle */}
            <div className="flex items-center gap-2 rounded-lg border border-border p-3 bg-muted/10">
              <input
                type="checkbox"
                id="isActive"
                name="isActive"
                checked={draft.isActive}
                onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
              />
              <label htmlFor="isActive" className="text-xs font-medium text-foreground cursor-pointer">
                Tayangkan testimoni ini di halaman utama (Status: Aktif)
              </label>
            </div>

            {/* Live Preview Card */}
            <div className="rounded-xl border border-border/80 bg-muted/20 p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Pratinjau Kartu (Live Preview):
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={previewTab === "id" ? "default" : "ghost"}
                    onClick={() => setPreviewTab("id")}
                    className="h-6 px-2 text-[11px]"
                  >
                    ID
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={previewTab === "en" ? "default" : "ghost"}
                    onClick={() => setPreviewTab("en")}
                    className="h-6 px-2 text-[11px]"
                  >
                    EN
                  </Button>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star
                        key={i}
                        className={cn(
                          "h-3.5 w-3.5",
                          i < draft.rating ? "fill-amber-400 text-amber-400" : "fill-muted text-muted"
                        )}
                      />
                    ))}
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
                      draft.tag === "employer"
                        ? "border border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                        : "border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    )}
                  >
                    {draft.tag === "employer" ? "Pemberi Kerja" : "Pencari Kerja"}
                  </span>
                </div>
                <p className="mt-2.5 text-xs italic text-foreground/90">
                  &ldquo;
                  {(previewTab === "en" && draft.contentEn ? draft.contentEn : draft.contentId) ||
                    "Isi testimoni akan muncul di sini..."}
                  &rdquo;
                </p>
                <div className="mt-3 flex items-center gap-2.5 border-t border-border/50 pt-2.5">
                  {draft.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={draft.avatarUrl}
                      alt={draft.name || "Avatar"}
                      className="h-8 w-8 rounded-full object-cover border border-border"
                    />
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      {draft.name
                        ? draft.name
                            .split(" ")
                            .slice(0, 2)
                            .map((w) => w[0]?.toUpperCase())
                            .join("")
                        : "BK"}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-foreground">{draft.name || "Nama Pengisi"}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {(previewTab === "en" && draft.roleEn ? draft.roleEn : draft.roleId) || "Posisi / Lokasi"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={closeModal} disabled={busy}>
                Batal
              </Button>
              <Button type="submit" disabled={busy || isPending} className="gap-2">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {modal?.type === "edit" ? "Perbarui Testimoni" : "Simpan Testimoni"}
              </Button>
            </div>
          </form>
        </div>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)} className="sm:max-w-md">
        <DialogCloseButton onClose={() => setDeleteTarget(null)} />
        <div className="space-y-4">
          <div className="flex items-center gap-3 text-destructive">
            <AlertCircle className="h-6 w-6" />
            <h3 className="font-heading text-lg font-bold">Hapus Testimoni?</h3>
          </div>
          <p className="text-sm text-muted-foreground">
            Apakah Anda yakin ingin menghapus testimoni dari{" "}
            <span className="font-semibold text-foreground">&ldquo;{deleteTarget?.name}&rdquo;</span>? Tindakan ini
            tidak dapat dibatalkan.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={busy}>
              Batal
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={busy || isPending} className="gap-2">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Hapus Testimoni
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
