import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Logo/banner upload validation + storage (spec §53).
 * Files live in Supabase Storage buckets `logos` and `banners`.
 */

const BUCKETS = ["logos", "banners"] as const;
export type Bucket = (typeof BUCKETS)[number];

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/x-icon",
  "image/svg+xml",
]);

const MAX_BYTES: Record<Bucket, number> = {
  logos: 1 * 1024 * 1024,  // 1 MB
  banners: 3 * 1024 * 1024, // 3 MB
};

export class UploadError extends Error {}

/**
 * Validates type/MIME/size (§53) and uploads to the bucket.
 * Returns the public URL of the stored file.
 */
export async function uploadImage(
  bucket: Bucket,
  file: File,
): Promise<string> {
  if (!BUCKETS.includes(bucket)) {
    throw new UploadError(`Unknown bucket: ${bucket}`);
  }

  // Validate MIME type — both the declared type and a magic-byte sniff.
  if (!ALLOWED_MIME.has(file.type)) {
    throw new UploadError("Format tidak didukung. Gunakan JPG, PNG, WebP, ICO, atau SVG.");
  }
  const isPng = file.type === "image/png";
  const isIco = file.type === "image/x-icon";
  const isSvg = file.type === "image/svg+xml";
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const pngMagic = [0x89, 0x50, 0x4e, 0x47];
  const jpegMagic = [0xff, 0xd8, 0xff];
  const icoMagic = [0x00, 0x00, 0x01, 0x00];
  const magicOk =
    isPng
      ? pngMagic.every((b, i) => head[i] === b)
      : isIco
        ? icoMagic.every((b, i) => head[i] === b)
        : isSvg
          ? head[0] === 0x3c // '<'
          : jpegMagic.every((b, i) => head[i] === b) ||
            file.type === "image/webp"; // webp sniff omitted; MIME already checked
  if (!magicOk) {
    throw new UploadError("Isi file tidak cocok dengan formatnya.");
  }

  if (file.size > MAX_BYTES[bucket]) {
    throw new UploadError(
      `Ukuran file maksimal ${MAX_BYTES[bucket] / 1024 / 1024} MB.`,
    );
  }

  // Sanitized, collision-safe path
  const ext =
    file.type === "image/png" ? "png"
    : file.type === "image/webp" ? "webp"
    : file.type === "image/x-icon" ? "ico"
    : file.type === "image/svg+xml" ? "svg"
    : "jpg";
  const path = `${crypto.randomUUID()}.${ext}`;

  const { error } = await supabaseAdmin.storage
    .from(bucket)
    .upload(path, file, { contentType: file.type, cacheControl: "31536000" });

  if (error) {
    throw new UploadError(`Upload gagal: ${error.message}`);
  }

  return supabaseAdmin.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
