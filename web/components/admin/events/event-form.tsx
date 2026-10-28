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
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import RichTextEditor from "@/components/ui/rich-text-editor";
import { Dialog, DialogCloseButton, DialogDescription, DialogTitle } from "@/components/ui/dialog";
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
  // Optional multi-day bound (migration 028). Empty = single-day event, so the
  // form behaves exactly as it did before for the common case.
  const [eventEndDate, setEventEndDate] = useState(initialEvent?.end_date || "");
  const [startTime, setStartTime] = useState(initialEvent?.start_time || "09:00 WITA");
  const [endTime, setEndTime] = useState(initialEvent?.end_time || "15:00 WITA");
  const [location, setLocation] = useState(initialEvent?.location || "");
  const [locationAddress, setLocationAddress] = useState(initialEvent?.location_address || "");
  const [mapsUrl, setMapsUrl] = useState(initialEvent?.maps_url || "");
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
  // Success popup state + the event that was just saved (the old inline banner
  // was too easy to miss, which made admins submit the same event twice).
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedEvent, setSavedEvent] = useState<{
    slug: string;
    title: string;
    status: EventStatus;
  } | null>(null);
  // Second, synchronous double-submit guard: a double click fires two submit
  // events before React re-renders, so `saving` state alone is not enough.
  const submitLock = useRef(false);

  const busy = saving;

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

  /** Clears every field back to the "new event" defaults. */
  const resetForm = () => {
    setTitle("");
    setOrganizer("");
    setCategory("Job Fair");
    setEventDate("");
    setEventEndDate("");
    setStartTime("09:00 WITA");
    setEndTime("15:00 WITA");
    setLocation("");
    setLocationAddress("");
    setMapsUrl("");
    setPosterUrl("");
    setRegistrationUrl("");
    setRegistrationInfo("");
    setPriceType("free");
    setPriceAmount(0);
    setSummary("");
    setContent("");
    setStatus("PUBLISHED");
    setFeatured(false);
    setUploadError("");
  };

  const closeSuccess = () => {
    setSuccessOpen(false);
    setResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Ignore extra submit events while a save is in flight (double click / Enter).
    if (submitLock.current || busy) return;
    submitLock.current = true;

    setSaving(true);
    setResult(null);

    const payload: EventPayload = {
      title,
      organizer,
      category,
      eventDate,
      // Blank means "single-day event"; the action stores NULL for that.
      eventEndDate: eventEndDate || null,
      startTime,
      endTime,
      location,
      locationAddress,
      mapsUrl: mapsUrl.trim() || null,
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
    submitLock.current = false;

    if (res.success) {
      // Show the confirmation as a modal popup (impossible to miss) …
      setSavedEvent({ slug: res.slug ?? initialEvent?.slug ?? "", title, status });
      setSuccessOpen(true);
      // … and start a brand-new event form empty, so the next entry can be typed
      // straight away instead of accidentally re-submitting the previous one.
      if (!initialEvent) resetForm();
      router.refresh();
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

      {/* Saving in progress — loud, persistent feedback so a slow save is never
          mistaken for a failure (which is what caused duplicate submissions). */}
      {saving && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm font-medium text-primary"
        >
          <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
          <span>
            Sedang menyimpan acara… Mohon tunggu sampai muncul notifikasi berhasil, dan jangan klik
            tombol simpan dua kali.
          </span>
        </div>
      )}

      {result?.error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold">Acara belum tersimpan</p>
            <p>{result.error}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6" aria-busy={busy}>
        {/* One fieldset disables every control (and the submit button) while the
            save is in flight, so the form cannot be submitted twice. */}
        <fieldset
          disabled={busy}
          className={
            busy
              ? "min-w-0 space-y-6 opacity-60"
              : "min-w-0 space-y-6"
          }
        >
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
                  onChange={(e) => {
                    const next = e.target.value;
                    setEventDate(next);
                    // Keep the range valid as the admin edits: an end date
                    // earlier than the new start is impossible, so clear it and
                    // let them re-pick. (Same rule the action and the DB
                    // constraint enforce.)
                    if (eventEndDate && next && eventEndDate < next) setEventEndDate("");
                  }}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="eventEndDate" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Tanggal Akhir <span className="normal-case font-normal">(opsional)</span>
              </Label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="eventEndDate"
                  type="date"
                  // `min` gives the native date picker a floor; the browser also
                  // blocks picking an earlier day. Not `required` — a single-day
                  // event simply leaves this empty.
                  min={eventDate || undefined}
                  value={eventEndDate}
                  onChange={(e) => setEventEndDate(e.target.value)}
                  aria-describedby="eventEndDateHint"
                  className="pl-9"
                />
              </div>
              <p id="eventEndDateHint" className="text-[11px] leading-snug text-muted-foreground">
                Isi hanya jika acara berlangsung lebih dari satu hari. Kosongkan untuk acara satu hari.
              </p>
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

            <div className="sm:col-span-3 space-y-1.5">
              <Label htmlFor="mapsUrl" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Google Maps Link (opsional)
              </Label>
              <div className="relative">
                <LinkIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="mapsUrl"
                  type="url"
                  inputMode="url"
                  placeholder="Contoh: https://maps.google.com/?q=... (kosongkan untuk online / tanpa tombol Maps)"
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  className="pl-9"
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Hanya tampil sebagai tombol &ldquo;Buka di Google Maps&rdquo; di halaman acara bila diisi.
                Kosongkan untuk acara online (mis. &ldquo;Online via Zoom&rdquo;) — tombolnya disembunyikan.
              </p>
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
                  className="h-44 w-auto max-w-full rounded-lg object-contain border border-border bg-black/10"
                />
                <div className="w-full min-w-0 flex-1 space-y-2 sm:w-auto">
                  <p className="truncate text-xs font-medium text-foreground">{posterUrl}</p>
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
              <RichTextEditor
                id="content"
                value={content}
                onChange={setContent}
                minHeight={220}
                placeholder="Tuliskan berita lengkap acara, persyaratan pendaftar, benefit/keuntungan, susunan acara, kontak panitia..."
              />
              <p className="text-[11px] text-muted-foreground">
                <strong className="text-foreground">Minimal 30 karakter.</strong> Mendukung format tebal,
                miring, garis bawah, daftar berpoin/bernomor, dan tautan — sama seperti deskripsi
                lowongan; format tampil utuh di halaman publik acara.
              </p>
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

        {/* Action Buttons — stacked full-width on mobile so they never overflow. */}
        <div className="flex flex-col-reverse items-stretch gap-3 pt-2 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="outline" type="button" asChild className="w-full sm:w-auto">
            <Link href="/admin/events">Batal</Link>
          </Button>

          <Button type="submit" disabled={busy} className="w-full min-w-[190px] sm:w-auto">
            {busy ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Menyimpan, mohon tunggu…
              </>
            ) : initialEvent ? (
              "Simpan Perubahan"
            ) : (
              "Publikasikan Acara"
            )}
          </Button>
        </div>

        {!initialEvent && (
          <p className="text-center text-xs text-muted-foreground sm:text-right">
            Setelah berhasil, form akan otomatis dikosongkan lagi untuk acara berikutnya.
          </p>
        )}
        </fieldset>
      </form>

      {/* Success popup — replaces the old small inline banner that admins missed,
          and keeps the page blocked until they acknowledge the result.
          Layout note: on mobile the buttons stack and the dialog content can get
          tall, so the body scrolls on its own while the footer (with the primary
          "Tambah Acara Lain" action) stays pinned and always visible. */}
      <Dialog
        open={successOpen}
        onOpenChange={(open) => {
          if (!open) closeSuccess();
        }}
        className="flex max-h-[92dvh] max-w-lg flex-col overflow-hidden p-0"
      >
        <DialogCloseButton onClose={closeSuccess} />

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-3 pt-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>

          <DialogTitle>
            {initialEvent ? "Perubahan acara berhasil disimpan!" : "Acara berhasil disimpan!"}
          </DialogTitle>

          <DialogDescription>
            {savedEvent?.title ? (
              <>
                <span className="font-semibold break-words text-foreground">&ldquo;{savedEvent.title}&rdquo;</span>{" "}
              </>
            ) : null}
            {savedEvent?.status === "PUBLISHED"
              ? "sudah tayang di halaman publik Acara & Job Fair."
              : savedEvent?.status === "DRAFT"
              ? "disimpan sebagai DRAFT — belum tayang di halaman publik."
              : "disimpan sebagai ARCHIVED (diarsipkan) — tidak tayang di halaman publik."}
          </DialogDescription>

          {!initialEvent && (
            <p className="rounded-xl bg-secondary/60 p-3 text-xs text-muted-foreground">
              Form sudah dikosongkan kembali. Anda bisa langsung mengisi acara berikutnya.
            </p>
          )}
        </div>

        {/* Always-visible action bar — pinned below the scrollable body. */}
        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-border bg-secondary/30 px-5 py-4 sm:flex-row sm:justify-end">
          {!initialEvent && (
            <Button variant="secondary" onClick={closeSuccess} className="w-full gap-1.5 sm:w-auto">
              <Plus className="h-4 w-4" />
              Tambah Acara Lain
            </Button>
          )}

          <Button variant="outline" asChild className="w-full sm:w-auto">
            <Link href="/admin/events">Kembali ke Daftar Acara</Link>
          </Button>

          {savedEvent?.slug && savedEvent.status === "PUBLISHED" && (
            <Button asChild className="w-full gap-1.5 sm:w-auto">
              <a href={`/events/${savedEvent.slug}`} target="_blank" rel="noopener noreferrer">
                <Eye className="h-4 w-4" />
                Lihat Acara
              </a>
            </Button>
          )}
        </div>
      </Dialog>
    </div>
  );
}
