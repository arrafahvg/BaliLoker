"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Loader2, Trash2, XCircle } from "lucide-react";
import { Input } from "@/components/ui/input";

/**
 * Shared single-image uploader for the employer wizard (logo + job poster).
 *
 * Mirrors POST /api/upload: the client pre-checks type/size for instant
 * feedback, the server re-validates MIME, magic bytes and the per-bucket size
 * cap (see web/lib/upload.ts). Uploads use XHR so the progress bar is real.
 */

type UploadState =
  | { phase: "idle" }
  | { phase: "uploading"; progress: number }
  | { phase: "done"; url: string }
  | { phase: "error"; message: string };

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const ACCEPT_ATTR = ACCEPTED.join(",");

export function ImageUpload({
  bucket,
  value,
  onChange,
  maxMb,
  successText,
  hint,
  previewClassName = "h-8 w-8 rounded object-cover",
  removeLabel,
  typeErrorText,
  sizeErrorText,
}: {
  /** Storage bucket handled by /api/upload. */
  bucket: "logos" | "posters";
  value: string;
  onChange: (url: string) => void;
  /** Client-side mirror of the server cap (MB). */
  maxMb: number;
  successText: string;
  hint: string;
  previewClassName?: string;
  removeLabel: string;
  /** Optional localized client-side errors (server messages are Indonesian-only). */
  typeErrorText?: string;
  sizeErrorText?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<UploadState>(value ? { phase: "done", url: value } : { phase: "idle" });

  const startUpload = (file: File) => {
    // Client-side pre-checks for fast feedback (server re-validates).
    if (!ACCEPTED.includes(file.type)) {
      setState({
        phase: "error",
        message: typeErrorText ?? "Format tidak didukung. Gunakan JPG, PNG, atau WebP.",
      });
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      setState({
        phase: "error",
        message: sizeErrorText ?? `Ukuran file maksimal ${maxMb} MB.`,
      });
      return;
    }

    setState({ phase: "uploading", progress: 0 });
    const body = new FormData();
    body.append("file", file);
    body.append("bucket", bucket);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        setState({ phase: "uploading", progress: Math.round((e.loaded / e.total) * 100) });
      }
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText) as { url?: string; error?: string };
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          onChange(data.url);
          setState({ phase: "done", url: data.url });
        } else {
          setState({ phase: "error", message: data.error ?? "Upload gagal." });
        }
      } catch {
        setState({ phase: "error", message: "Upload gagal." });
      }
    };
    xhr.onerror = () => setState({ phase: "error", message: "Koneksi gagal saat mengunggah." });
    xhr.send(body);
  };

  const clear = () => {
    onChange("");
    setState({ phase: "idle" });
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="space-y-2">
      <Input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        className="py-2"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) startUpload(file);
        }}
      />

      {state.phase === "uploading" && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${state.progress}%` }}
            />
          </div>
          <span className="w-10 text-right font-medium">{state.progress}%</span>
        </div>
      )}

      {state.phase === "done" && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successText}</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={state.url} alt="" className={`ml-auto ${previewClassName}`} />
          <button
            type="button"
            onClick={clear}
            aria-label={removeLabel}
            className="rounded p-1 text-emerald-700 transition-colors hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}

      {state.phase === "error" && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>{state.message}</span>
          <button
            type="button"
            className="ml-auto font-medium underline"
            onClick={() => {
              setState({ phase: "idle" });
              inputRef.current?.click();
            }}
          >
            Coba lagi
          </button>
        </div>
      )}

      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
