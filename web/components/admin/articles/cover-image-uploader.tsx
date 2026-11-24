"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { UploadCloud, X, Loader2, Image as ImageIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface CoverImageUploaderProps {
  value: string | null;
  altText: string | null;
  onChange: (url: string | null, alt: string | null) => void;
}

export default function CoverImageUploader({
  value,
  altText,
  onChange,
}: CoverImageUploaderProps) {
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Hanya format gambar yang didukung (JPG, PNG, WebP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Ukuran gambar maksimal 5 MB.");
      return;
    }

    try {
      setIsUploading(true);
      const supabase = createClient();
      const ext = file.name.split(".").pop() || "jpg";
      const sanitizedBase = file.name
        .replace(/\.[^/.]+$/, "")
        .replace(/[^a-zA-Z0-9_-]/g, "-")
        .toLowerCase();
      const filePath = `covers/${Date.now()}-${sanitizedBase}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("article-images")
        .upload(filePath, file, {
          cacheControl: "31536000",
          upsert: true,
        });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      const { data } = supabase.storage
        .from("article-images")
        .getPublicUrl(filePath);

      if (data?.publicUrl) {
        const defaultAlt = altText || sanitizedBase.replace(/-/g, " ");
        onChange(data.publicUrl, defaultAlt);
      }
    } catch (err) {
      alert(err instanceof Error ? `Upload gagal: ${err.message}` : "Gagal mengupload cover image.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemove = () => {
    onChange(null, null);
  };

  return (
    <div className="space-y-3">
      <Label className="text-sm font-semibold">Gambar Sampul (Cover Image)</Label>

      {value ? (
        <div className="space-y-3">
          <div className="relative aspect-video w-full max-w-lg overflow-hidden rounded-xl border border-border bg-muted/40 shadow-sm">
            <Image
              src={value}
              alt={altText || "Cover Artikel"}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 512px"
            />
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleRemove}
              className="absolute right-2 top-2 h-8 w-8 rounded-full p-0 shadow-md"
              title="Hapus Cover"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="max-w-lg space-y-1.5">
            <Label className="text-xs text-muted-foreground">Keterangan Gambar (Alt Text SEO)</Label>
            <Input
              type="text"
              value={altText || ""}
              onChange={(e) => onChange(value, e.target.value)}
              placeholder="Contoh: Suasana kerja dan rekrutmen di kantor Bali"
              className="text-xs sm:text-sm"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="text-xs"
          >
            {isUploading ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImageIcon className="mr-1.5 h-3.5 w-3.5" />
            )}
            Ganti Gambar
          </Button>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-input bg-card/60 p-6 text-center transition-colors hover:border-primary/60 hover:bg-card"
        >
          {isUploading ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Mengunggah gambar langsung ke penyimpanan...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="rounded-full bg-primary/10 p-3 text-primary">
                <UploadCloud className="h-6 w-6" />
              </div>
              <p className="text-sm font-medium text-foreground">Klik untuk memilih gambar sampul</p>
              <p className="text-xs text-muted-foreground">JPG, PNG, atau WebP (Maks. 5 MB). Diunggah langsung dari browser.</p>
            </div>
          )}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleUpload}
      />
    </div>
  );
}
