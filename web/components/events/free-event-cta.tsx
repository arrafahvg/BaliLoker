"use client";

import { Mail, MessageCircle, Sparkles, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";

interface FreeEventCtaProps {
  compact?: boolean;
  className?: string;
}

export default function FreeEventCta({ compact = false, className = "" }: FreeEventCtaProps) {
  const waUrl =
    "https://wa.me/628996461000?text=" +
    encodeURIComponent("Halo Admin BaliKerja, saya ingin pasang informasi acara/job fair gratis di BaliKerja.");
  const mailUrl =
    "mailto:admin@bali-kerja.com?subject=" +
    encodeURIComponent("Pengajuan Info Acara / Job Fair - BaliKerja") +
    "&body=" +
    encodeURIComponent(
      "Halo Admin BaliKerja,\n\nSaya ingin memasang info acara berikut secara gratis di BaliKerja:\n- Nama Acara:\n- Penyelenggara:\n- Tanggal & Waktu:\n- Lokasi:\n- Link Pendaftaran:\n- Deskripsi:\n\n(Lampirkan poster flyer acara)"
    );

  if (compact) {
    return (
      <div
        className={`flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5 ${className}`}
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-foreground">
              Punya Info Acara atau Job Fair di Bali?
            </h3>
            <p className="text-xs text-muted-foreground">
              Gratis pasang acara Anda di BaliKerja. Hubungi admin kami melalui WhatsApp atau Email.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            asChild
            size="sm"
            className="w-full sm:w-auto bg-[#25D366] hover:bg-[#20bd5a] text-white font-semibold gap-1.5 shadow-sm"
          >
            <a href={waUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4" />
              WhatsApp Admin
            </a>
          </Button>
          <Button asChild size="sm" variant="outline" className="w-full sm:w-auto gap-1.5">
            <a href={mailUrl}>
              <Mail className="h-4 w-4" />
              Email
            </a>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-secondary/40 p-6 sm:p-8 shadow-sm ${className}`}
    >
      <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Megaphone className="h-3.5 w-3.5" />
            100% Gratis Tanpa Biaya
          </div>
          <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Punya Info Acara, Job Fair, atau Workshop di Bali?
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Bantu talenta dan pencari kerja di Bali menemukan acara Anda. Publikasikan agenda kegiatan, bursa kerja, seminar, atau pelatihan Anda secara gratis di BaliKerja.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>• WhatsApp: <strong className="text-foreground">+62 899-6461-000</strong></span>
            <span>• Email: <strong className="text-foreground">admin@bali-kerja.com</strong></span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto shrink-0">
          <Button
            asChild
            size="lg"
            className="bg-[#25D366] hover:bg-[#20bd5a] text-white font-semibold gap-2 shadow-md hover:shadow-lg transition-all"
          >
            <a href={waUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-5 w-5" />
              Kirim via WhatsApp
            </a>
          </Button>
          <Button asChild size="lg" variant="outline" className="gap-2 bg-card/80 hover:bg-card">
            <a href={mailUrl}>
              <Mail className="h-5 w-5" />
              Kirim via Email
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}
