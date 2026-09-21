"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Building,
  Link as LinkIcon,
  Tag,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  DollarSign,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  saveEventAction,
  type EventPayload,
  type EventActionResult,
} from "@/app/admin/(dashboard)/actions";
import type { EventRow, EventStatus, EventPriceType } from "@/types/database";

interface EventFormProps {
  initialEvent?: EventRow | null;
}

const CATEGORIES = [
  "Job Fair",
  "Walk-in Interview",
  "Workshop & Pelatihan",
  "Seminar & Talkshow",
  "Networking & Meetup",
  "Webinar Online",
  "Kompetisi & Expo",
  "Umum",
];

export default function EventForm({ initialEvent }: EventFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(initialEvent?.title || "");
  const [organizer, setOrganizer] = useState(initialEvent?.organizer || "");
  const [category, setCategory] = useState(initialEvent?.category || "Job Fair");
  const [eventDate, setEventDate] = useState(initialEvent?.event_date || "");
  const [startTime, setStartTime] = useState(initialEvent?.start_time || "09:00 WITA");
  const [endTime, setEndTime] = useState(initialEvent?.end_time || "15:00 WITA");
  const [location, setLocation] = useState(initialEvent?.location || "");
  const [locationAddress, setLocationAddress] = useState(initialEvent?.location_address || "");
  const [posterUrl, setPosterUrl] = useState(initialEvent?.poster_url || "");
  const [registrationUrl, setRegistrationUrl] = useState(initialEvent?.registration_url || "");
  const [registrationInfo, setRegistrationInfo] = useState(initialEvent?.registration_info || "");
  const [priceType, setPriceType] = useState<EventPriceType>(initialEvent?.price_type || "free");
  const [priceAmount, setPriceAmount] = useState<number>(initialEvent?.price_amount || 0);
  const [summary, setSummary] = useState(initialEvent?.summary || "");
  const [content, setContent] = useState(initialEvent?.content || "");
  const [status, setStatus] = useState<EventStatus>(initialEvent?.status || "PUBLISHED");
  const [featured, setFeatured] = useState<boolean>(initialEvent?.featured || false);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");

  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<EventActionResult | null>(null);

  const handleUpload = (file: File) => {
    setUploadError("");
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Ukuran poster maksimal 5 MB.");
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    const body = new FormData();
    body.append("file", file);
    body.append("bucket", "posters");

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        setUploadProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      setUploading(false);
      try {
        const data = JSON.parse(xhr.responseText) as { url?: string; error?: string };
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          setPosterUrl(data.url);
        } else {
          setUploadError(data.error || "Gagal mengunggah poster.");
        }
      } catch {
        setUploadError("Gagal mengunggah poster.");
      }
    };
    xhr.onerror = () => {
      setUploading(false);
      setUploadError("Koneksi gagal saat mengunggah poster.");
    };
    xhr.send(body);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setResult(null);

    const payload: EventPayload = {
      title,
      organizer,
      category,
      eventDate,
      startTime,
      endTime,
      location,
      locationAddress,
      posterUrl: posterUrl.trim() || null,
      registrationUrl: registrationUrl.trim() || null,
      registrationInfo,
      priceType,
      priceAmount: priceType === "free" ? 0 : Number(priceAmount),
      summary,
      content,
      status,
      featured,
    };

    const res = await saveEventAction(initialEvent?.id || null, payload);
    setSaving(false);
    setResult(res);

    if (res.success) {
      setTimeout(() => {
        router.push("/admin/events");
        router.refresh();
      }, 800);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild className="h-9 w-9">
            <Link href="/admin/events">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="font-heading text-xl font-bold text-foreground sm:text-2xl">
              {initialEvent ? "Edit Acara" : "Tambah Acara Baru"}
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Kelola informasi acara, poster, tanggal, dan pendaftaran untuk dipublikasikan di BaliKerja.
            </p>
          </div>
        </div>

        {initialEvent && (
          <Button variant="secondary" size="sm" asChild className="gap-1.5 self-start sm:self-auto">
            <Link href={`/events/${initialEvent.slug}`} target="_blank">
              <Eye className="h-3.5 w-3.5" />
              Lihat di Web
            </Link>
          </Button>
        )}
      </div>

      {result?.error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{result.error}</span>
        </div>
      )}

      {result?.success && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{result.success}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info Card */}
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4 shadow-sm">
          <h2 className="font-heading text-base font-semibold text-foreground border-b border-border pb-3">
            Informasi Utama Acara
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="title" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Judul Acara *
              </Label>
              <Input
                id="title"
                required
                placeholder="Contoh: Bali Career & Hospitality Expo 2026"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="text-base"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="organizer" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Penyelenggara / Organizer *
              </Label>
              <div className="relative">
                <Building className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="organizer"
                  required
                  placeholder="Contoh: Disnaker Bali / Hotel Association"
                  value={organizer}
                  onChange={(e) => setOrganizer(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="category" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Kategori Acara *
              </Label>
              <div className="relative">
                <Tag className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <select
                  id="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Date, Time & Venue Card */}
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4 shadow-sm">
          <h2 className="font-heading text-base font-semibold text-foreground border-b border-border pb-3">
            Waktu & Lokasi
          </h2>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="eventDate" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Tanggal Acara (YYYY-MM-DD) *
              </Label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="eventDate"
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="startTime" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Jam Mulai
              </Label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="startTime"
                  placeholder="09:00 WITA"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="endTime" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Jam Selesai
              </Label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="endTime"
                  placeholder="15:00 WITA / Selesai"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="location" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Kota / Wilayah / Tempat *
              </Label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="location"
                  required
                  placeholder="Contoh: Denpasar / Kuta / Online via Zoom"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="sm:col-span-1 space-y-1.5">
              <Label htmlFor="priceType" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Biaya Masuk
              </Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <select
                  id="priceType"
                  value={priceType}
                  onChange={(e) => setPriceType(e.target.value as EventPriceType)}
                  className="flex h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 py-2 text-sm"
                >
                  <option value="free">Gratis / Free</option>
                  <option value="paid">Berbayar</option>
                </select>
              </div>
            </div>

            {priceType === "paid" && (
              <div className="sm:col-span-3 space-y-1.5">
                <Label htmlFor="priceAmount" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Nominal Tiket / Biaya (Rp)
                </Label>
                <Input
                  id="priceAmount"
                  type="number"
                  placeholder="Contoh: 50000"
                  value={priceAmount}
                  onChange={(e) => setPriceAmount(Number(e.target.value))}
                />
              </div>
            )}

            <div className="sm:col-span-3 space-y-1.5">
              <Label htmlFor="locationAddress" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Alamat Lengkap / Gedung / Link Webinar
              </Label>
              <Input
                id="locationAddress"
                placeholder="Contoh: Gedung Nari Graha, Jl. WR Supratman No. 302, Denpasar"
                value={locationAddress}
                onChange={(e) => setLocationAddress(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Poster & Media Card */}
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4 shadow-sm">
          <h2 className="font-heading text-base font-semibold text-foreground border-b border-border pb-3">
            Poster & Flyer Acara
          </h2>

          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Unggah poster resmi acara (JPG, PNG, atau WebP, maks. 5 MB). Poster akan ditampilkan di halaman detail berita acara dan dapat di-zoom oleh pengunjung.
            </p>

            {posterUrl ? (
              <div className="flex flex-col sm:flex-row items-start gap-4 rounded-xl border border-border bg-secondary/30 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={posterUrl}
                  alt="Poster preview"
                  className="h-44 w-auto rounded-lg object-contain border border-border bg-black/10"
                />
                <div className="space-y-2 flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{posterUrl}</p>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => setPosterUrl("")}
                    className="gap-1.5"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus Poster
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border/80 p-6 text-center hover:border-primary/50 transition-colors">
                <UploadCloud className="h-10 w-10 text-muted-foreground/60 mb-2" />
                <p className="text-sm font-medium text-foreground">Pilih file poster atau seret ke sini</p>
                <p className="text-xs text-muted-foreground mt-1">PNG, JPG, WebP hingga 5 MB</p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUpload(file);
                  }}
                />

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 gap-1.5"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Mengunggah ({uploadProgress}%)
                    </>
                  ) : (
                    <>
                      <UploadCloud className="h-3.5 w-3.5" />
                      Pilih Gambar
                    </>
                  )}
                </Button>

                {uploadError && (
                  <p className="mt-2 text-xs text-destructive">{uploadError}</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Content & Registration Card */}
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4 shadow-sm">
          <h2 className="font-heading text-base font-semibold text-foreground border-b border-border pb-3">
            Deskripsi Berita & Cara Pendaftaran
          </h2>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="summary" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Ringkasan Singkat (Untuk kartu preview di Beranda & SEO)
              </Label>
              <Input
                id="summary"
                placeholder="Contoh: Hadiri bursa kerja terbesar di Bali dengan puluhan hotel dan restoran bintang 5..."
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="content" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Detail Lengkap Acara (Gaya Berita / Artikel) *
              </Label>
              <Textarea
                id="content"
                required
                rows={10}
                placeholder="Tuliskan berita lengkap acara, persyaratan pendaftar, benefit/keuntungan, susunan acara, kontak panitia..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="font-mono text-sm leading-relaxed"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="registrationUrl" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Link / URL Pendaftaran (Opsional)
                </Label>
                <div className="relative">
                  <LinkIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="registrationUrl"
                    type="url"
                    placeholder="https://forms.gle/... atau https://event.com/daftar"
                    value={registrationUrl}
                    onChange={(e) => setRegistrationUrl(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="registrationInfo" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Petunjuk / Kontak Pendaftaran
                </Label>
                <Input
                  id="registrationInfo"
                  placeholder="Contoh: Langsung datang membawa CV atau WA: 081234..."
                  value={registrationInfo}
                  onChange={(e) => setRegistrationInfo(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Publishing Settings */}
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 space-y-4 shadow-sm">
          <h2 className="font-heading text-base font-semibold text-foreground border-b border-border pb-3">
            Pengaturan Publikasi
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="status" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Status Publikasi
              </Label>
              <select
                id="status"
                value={status}
                onChange={(e) => setStatus(e.target.value as EventStatus)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="PUBLISHED">PUBLISHED (Tampil di Publik)</option>
                <option value="DRAFT">DRAFT (Disimpan saja)</option>
                <option value="ARCHIVED">ARCHIVED (Diarsipkan)</option>
              </select>
            </div>

            <div className="flex items-center gap-3 pt-6">
              <input
                id="featured"
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              <Label htmlFor="featured" className="text-sm font-medium cursor-pointer">
                Sematkan sebagai Acara Unggulan (Featured)
              </Label>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" type="button" asChild>
            <Link href="/admin/events">Batal</Link>
          </Button>

          <Button type="submit" disabled={saving} className="min-w-[140px]">
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Menyimpan...
              </>
            ) : initialEvent ? (
              "Simpan Perubahan"
            ) : (
              "Publikasikan Acara"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
