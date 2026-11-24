"use client";

import Image from "next/image";
import { Dialog, DialogHeader, DialogTitle, DialogCloseButton } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Clock, User, Calendar, ExternalLink } from "lucide-react";

interface ArticlePreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  category: string;
  authorName: string;
  readingTimeMinutes: number;
  coverImageUrl?: string | null;
  coverImageAlt?: string | null;
  contentHtml: string;
  excerpt?: string | null;
}

export default function ArticlePreviewModal({
  open,
  onOpenChange,
  title,
  category,
  authorName,
  readingTimeMinutes,
  coverImageUrl,
  coverImageAlt,
  contentHtml,
  excerpt,
}: ArticlePreviewModalProps) {
  const currentDate = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
  }).format(new Date());

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-h-[90vh] max-w-4xl p-6 sm:p-8">
      <DialogCloseButton onClose={() => onOpenChange(false)} />
      <DialogHeader>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <ExternalLink className="h-3.5 w-3.5" />
            Pratinjau Artikel (Live Preview)
          </span>
        </div>
        <DialogTitle>
          {title || "Judul Artikel Belum Diisi"}
        </DialogTitle>
      </DialogHeader>

      <div className="py-2">
        {/* Metadata banner */}
        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-muted-foreground pb-4 border-b border-border/60">
          <Badge variant="secondary" className="font-semibold text-primary">
            {category}
          </Badge>
          <span className="flex items-center gap-1">
            <User className="h-3.5 w-3.5" />
            {authorName || "Tim BaliKerja"}
          </span>
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {currentDate}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {readingTimeMinutes} menit baca
          </span>
        </div>

        {excerpt && (
          <p className="mt-4 text-base italic text-muted-foreground border-l-2 border-primary/50 pl-4 py-1">
            {excerpt}
          </p>
        )}

        {/* Cover Image */}
        {coverImageUrl && (
          <div className="relative mt-6 aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border shadow-sm">
            <Image
              src={coverImageUrl}
              alt={coverImageAlt || title}
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 896px"
            />
          </div>
        )}

        {/* Rendered HTML */}
        <div
          className="prose prose-neutral max-w-none mt-8 text-foreground prose-headings:font-heading prose-headings:text-foreground prose-a:text-primary"
          dangerouslySetInnerHTML={{
            __html: contentHtml || "<p class='text-muted-foreground italic'>Isi artikel masih kosong.</p>",
          }}
        />
      </div>
    </Dialog>
  );
}
