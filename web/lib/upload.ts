import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Image upload validation + storage (spec §53).
 * Files live in Supabase Storage buckets `logos`, `banners` and `posters`.
 */

const BUCKET_NAMES = ["logos", "banners", "posters", "article-images"] as const;
export type Bucket = (typeof BUCKET_NAMES)[number];

/** Icons/logos may be SVG/ICO; photos (posters/article-images) may not. */
const BRAND_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/x-icon",
  "image/svg+xml",
]);

const PHOTO_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

const BUCKET_CONFIG: Record<Bucket, { mime: Set<string>; maxBytes: number; maxMb: number }> = {
  logos: { mime: BRAND_MIME, maxBytes: 1 * 1024 * 1024, maxMb: 1 },
  banners: { mime: BRAND_MIME, maxBytes: 3 * 1024 * 1024, maxMb: 3 },
  // Job posters: one optional photo per posting (migration 022).
  posters: { mime: PHOTO_MIME, maxBytes: 5 * 1024 * 1024, maxMb: 5 },
  // Article cover & inline images
  "article-images": { mime: PHOTO_MIME, maxBytes: 5 * 1024 * 1024, maxMb: 5 },
};

/** Maximum upload size per bucket, in bytes — used by the client-side pre-check too. */
export const MAX_UPLOAD_BYTES: Record<Bucket, number> = {
  logos: BUCKET_CONFIG.logos.maxBytes,
  banners: BUCKET_CONFIG.banners.maxBytes,
  posters: BUCKET_CONFIG.posters.maxBytes,
  "article-images": BUCKET_CONFIG["article-images"].maxBytes,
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
  if (!BUCKET_NAMES.includes(bucket)) {
    throw new UploadError(`Unknown bucket: ${bucket}`);
  }
  const config = BUCKET_CONFIG[bucket];

  // Validate MIME type — both the declared type and a magic-byte sniff.
  if (!config.mime.has(file.type)) {
    const formats = [...config.mime]
      .map((m) => (m === "image/jpeg" ? "JPG" : m.split("/")[1].toUpperCase()))
      .join(", ");
    throw new UploadError(`Format tidak didukung. Gunakan ${formats}.`);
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

  if (file.size > config.maxBytes) {
    throw new UploadError(`Ukuran file maksimal ${config.maxMb} MB.`);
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

