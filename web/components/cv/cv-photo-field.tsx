"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cvPhotoDimensions, type CvPhoto } from "@/lib/cv/resume";

/**
 * Optional profile photo (docs/BALI_KERJA_CV_MAKER_SPEC.md §5).
 *
 * Uploads to /api/cv/[token]/photo (max 5 MB, JPEG/PNG/WebP) and writes the
 * returned URL into the CV state, so the normal autosave persists it — there is
 * only one write path for CV data. Size is chosen in millimetres (3×4, 4×6 or a
 * custom size) so what the user picks is exactly what prints.
 */

const MAX_BYTES = 5 * 1024 * 1024;

export default function CvPhotoField({
  token,
  photo,
  onChange,
}: {
  token: string;
  photo: CvPhoto;
  onChange: (next: CvPhoto) => void;
}) {
  const { t } = useLang();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const dims = cvPhotoDimensions(photo);

  const upload = async (file: File) => {
    setError("");
    if (file.size > MAX_BYTES) {
      setError(t("cv_photo_too_big"));
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch(`/api/cv/${token}/photo`, { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as { url?: string };
      if (!res.ok || !json.url) throw new Error("UPLOAD_FAILED");
      onChange({ ...photo, url: json.url });
    } catch {
      setError(t("cv_photo_error"));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <Label>{t("cv_photo_title")}</Label>
      <p className="mb-3 text-xs text-muted-foreground">{t("cv_photo_hint")}</p>

      <div className="flex items-start gap-4">
        <div
          className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-secondary/40"
          style={{ width: `${dims.widthMm * 2.2}px`, height: `${dims.heightMm * 2.2}px` }}
        >
          {photo.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo.url} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="rounded-full"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
              {busy ? t("cv_photo_uploading") : photo.url ? t("cv_photo_replace") : t("cv_photo_upload")}
            </Button>
            {photo.url ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange({ ...photo, url: "" })}
                className="rounded-full text-destructive"
              >
                <Trash2 className="h-4 w-4" />
                {t("cv_photo_remove")}
              </Button>
            ) : null}
          </div>

          <CvPhotoSizePicker photo={photo} onChange={onChange} />

          {error ? <p className="text-sm font-medium text-destructive">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}

/** Photo size: two print presets plus a clamped custom size in millimetres. */
function CvPhotoSizePicker({
  photo,
  onChange,
}: {
  photo: CvPhoto;
  onChange: (next: CvPhoto) => void;
}) {
  const { t } = useLang();
  const presets: { key: "3x4" | "4x6"; label: string }[] = [
    { key: "3x4", label: "3 × 4" },
    { key: "4x6", label: "4 × 6" },
  ];
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-foreground">{t("cv_photo_size")}</p>
      <div className="flex flex-wrap items-center gap-2">
        {presets.map((preset) => (
          <button
            key={preset.key}
            type="button"
            onClick={() => onChange({ ...photo, size: preset.key })}
            className={
              photo.size === preset.key
                ? "rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
                : "rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
            }
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange({ ...photo, size: "custom" })}
          className={
            photo.size === "custom"
              ? "rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
              : "rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
          }
        >
          {t("cv_photo_custom")}
        </button>
      </div>
      {photo.size === "custom" ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-2">
          <label className="text-xs text-muted-foreground" htmlFor="cv-photo-w">
            {t("cv_photo_width")}
          </label>
          <input
            id="cv-photo-w"
            type="number"
            min={15}
            max={60}
            value={photo.widthMm}
            onChange={(e) => onChange({ ...photo, widthMm: Number(e.target.value) })}
            className="h-9 w-20 rounded-xl border border-input bg-background px-2 text-sm"
          />
          <label className="text-xs text-muted-foreground" htmlFor="cv-photo-h">
            {t("cv_photo_height")}
          </label>
          <input
            id="cv-photo-h"
            type="number"
            min={15}
            max={80}
            value={photo.heightMm}
            onChange={(e) => onChange({ ...photo, heightMm: Number(e.target.value) })}
            className="h-9 w-20 rounded-xl border border-input bg-background px-2 text-sm"
          />
          <span className="text-xs text-muted-foreground">mm</span>
        </div>
      ) : null}
    </div>
  );
}