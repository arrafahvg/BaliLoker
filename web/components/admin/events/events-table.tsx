"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  Calendar,
  MapPin,
  ExternalLink,
  Edit2,
  Trash2,
  Clock,
  Tag,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  deleteEventAction,
  toggleEventStatusAction,
} from "@/app/admin/(dashboard)/actions";
import { formatEventDateRange, getBaliTodayString } from "@/lib/events/format";
import type { EventRow, EventStatus } from "@/types/database";

interface EventsTableProps {
  initialEvents: EventRow[];
}

export default function EventsTable({ initialEvents }: EventsTableProps) {
  const [events, setEvents] = useState<EventRow[]>(initialEvents);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "upcoming" | "past" | "draft">("all");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const today = getBaliTodayString();

  const filteredEvents = events.filter((ev) => {
    const matchesSearch =
      ev.title.toLowerCase().includes(search.toLowerCase()) ||
      ev.organizer.toLowerCase().includes(search.toLowerCase()) ||
      ev.location.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    if (statusFilter === "upcoming") {
      // An event counts as upcoming while ANY of its days are still ahead, so a
      // multi-day run (migration 028) stays in "upcoming" until its LAST day
      // has passed — `>= today` on the closing date keeps a same-day event here.
      return ev.status === "PUBLISHED" && (ev.end_date || ev.event_date) >= today;
    }
    if (statusFilter === "past") {
      return (ev.end_date || ev.event_date) < today;
    }
    if (statusFilter === "draft") {
      return ev.status === "DRAFT";
    }
    return true;
  });

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Yakin ingin menghapus acara "${title}"? Tindakan ini tidak dapat dibatalkan.`)) {
      return;
    }

    setLoadingId(id);
    setMessage(null);

    const res = await deleteEventAction(id);
    setLoadingId(null);

    if (res.success) {
      setEvents((prev) => prev.filter((e) => e.id !== id));
      setMessage({ type: "success", text: res.success });
    } else {
      setMessage({ type: "error", text: res.error || "Gagal menghapus acara." });
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: EventStatus) => {
    const nextStatus: EventStatus =
      currentStatus === "PUBLISHED" ? "DRAFT" : "PUBLISHED";

    setLoadingId(id);
    setMessage(null);

    const res = await toggleEventStatusAction(id, nextStatus);
    setLoadingId(null);

    if (res.success) {
      setEvents((prev) =>
        prev.map((e) => (e.id === id ? { ...e, status: nextStatus } : e))
      );
      setMessage({ type: "success", text: res.success });
    } else {
      setMessage({ type: "error", text: res.error || "Gagal mengubah status." });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-foreground">
            Kelola Acara & Event
          </h1>
          <p className="text-sm text-muted-foreground">
            Daftar acara, job fair, workshop, dan agenda kerja di Bali.
          </p>
        </div>

        <Button asChild className="gap-2 self-start sm:self-auto shadow-sm">
          <Link href="/admin/events/new">
            <Plus className="h-4 w-4" />
            Tambah Acara
          </Link>
        </Button>
      </div>

      {message && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border p-4 text-sm ${
            message.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Filter and Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Cari acara, penyelenggara, lokasi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-sm"
          />
        </div>

        <div className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-xl border border-border bg-card p-1">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "all"
                ? "bg-primary text-primary-foreground font-semibold"
                : "text-muted-foreground hover:bg-secondary"
            }`}
          >
            Semua ({events.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("upcoming")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "upcoming"
                ? "bg-primary text-primary-foreground font-semibold"
                : "text-muted-foreground hover:bg-secondary"
            }`}
          >
            Mendatang
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("past")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "past"
                ? "bg-primary text-primary-foreground font-semibold"
                : "text-muted-foreground hover:bg-secondary"
            }`}
          >
            Selesai / Lewat
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("draft")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "draft"
                ? "bg-primary text-primary-foreground font-semibold"
                : "text-muted-foreground hover:bg-secondary"
            }`}
          >
            Draft
          </button>
        </div>
      </div>

      {/* Events Table / Card List */}
      <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
        {filteredEvents.length === 0 ? (
          <div className="p-12 text-center">
            <Calendar className="mx-auto h-12 w-12 text-muted-foreground/50 mb-3" />
            <h3 className="font-heading text-base font-semibold text-foreground">
              Belum ada acara ditemukan
            </h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1 mb-4">
              {search || statusFilter !== "all"
                ? "Tidak ada acara yang cocok dengan filter pencarian Anda."
                : "Mulai tambahkan acara perdana seperti Job Fair, workshop, atau pelatihan kerja."}
            </p>
            <Button asChild size="sm">
              <Link href="/admin/events/new">Tambah Acara Baru</Link>
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="px-4 py-3.5">Poster</th>
                  <th className="px-4 py-3.5">Acara & Penyelenggara</th>
                  <th className="px-4 py-3.5">Kategori</th>
                  <th className="px-4 py-3.5">Tanggal & Waktu</th>
                  <th className="px-4 py-3.5">Lokasi</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredEvents.map((ev) => {
                  const isPast = (ev.end_date || ev.event_date) < today;
                  const isLoading = loadingId === ev.id;

                  return (
                    <tr key={ev.id} className="hover:bg-muted/30 transition-colors">
                      {/* Poster Thumbnail */}
                      <td className="px-4 py-3.5 align-middle">
                        {ev.poster_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={ev.poster_url}
                            alt={ev.title}
                            className="h-12 w-12 rounded-lg object-cover border border-border bg-secondary"
                          />
                        ) : (
                          <div className="h-12 w-12 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground border border-border">
                            <Calendar className="h-5 w-5" />
                          </div>
                        )}
                      </td>

                      {/* Title & Organizer */}
                      <td className="px-4 py-3.5 align-middle max-w-xs">
                        <div className="font-semibold text-foreground hover:text-primary">
                          <Link href={`/admin/events/${ev.id}`}>{ev.title}</Link>
                        </div>
                        <p className="text-xs text-muted-foreground">{ev.organizer}</p>
                        {ev.featured && (
                          // WCAG AA (a11y): was `text-amber-600` (2.95:1 on the
                          // amber tint, 2.89:1 on hover). `#855b00` = 5.56:1 / 5.46:1.
                          <Badge
                            variant="secondary"
                            className="mt-1 border-amber-500/20 bg-amber-500/10 text-[10px] text-[#855b00]"
                          >
                            Featured
                          </Badge>
                        )}
                      </td>

                      {/* Category */}
                      <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1 text-xs text-secondary-foreground">
                          <Tag className="h-3 w-3 text-muted-foreground" />
                          {ev.category}
                        </span>
                      </td>

                      {/* Date & Time */}
                      <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                        <div className="font-medium text-xs text-foreground">
                          {formatEventDateRange(ev.event_date, ev.end_date, "id")}
                        </div>
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Clock className="h-3 w-3" />
                          {ev.start_time || "Waktu belum ditentukan"}
                        </div>
                      </td>

                      {/* Location */}
                      <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-1 text-xs text-foreground">
                          <MapPin className="h-3 w-3 text-primary shrink-0" />
                          <span>{ev.location}</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {ev.price_type === "free" ? (
                            <span className="text-emerald-600 font-medium">Gratis</span>
                          ) : (
                            <span>Rp {ev.price_amount.toLocaleString("id-ID")}</span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          <button
                            type="button"
                            disabled={isLoading}
                            onClick={() => handleToggleStatus(ev.id, ev.status)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-opacity hover:opacity-80 ${
                              ev.status === "PUBLISHED"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : ev.status === "DRAFT"
                                ? "bg-secondary text-muted-foreground"
                                : "bg-destructive/15 text-destructive"
                            }`}
                            title="Klik untuk mengubah status (PUBLISHED / DRAFT)"
                          >
                            {isLoading ? (
                              <Loader2 className="h-2.5 w-2.5 animate-spin" />
                            ) : (
                              <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            )}
                            {ev.status}
                          </button>

                          {isPast && (
                            <span className="text-[10px] text-muted-foreground">
                              (Acara selesai)
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {ev.status === "PUBLISHED" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              asChild
                              title="Buka Halaman Acara"
                            >
                              <Link href={`/events/${ev.slug}`} target="_blank">
                                <ExternalLink className="h-4 w-4" />
                              </Link>
                            </Button>
                          )}

                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            asChild
                            title="Edit Acara"
                          >
                            <Link href={`/admin/events/${ev.id}`}>
                              <Edit2 className="h-4 w-4" />
                            </Link>
                          </Button>

                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={isLoading}
                            onClick={() => handleDelete(ev.id, ev.title)}
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            title="Hapus Acara"
                          >
                            {isLoading ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
