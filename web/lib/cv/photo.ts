import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * CV profile-photo upload (docs/BALI_KERJA_CV_MAKER_SPEC.md §5).
 *
 * Deliberately separate from `lib/upload.ts`: the employer buckets accept
 * SVG/ICO up to 1–3 MB, while a CV photo must be a raster image (JPEG/PNG/WebP)
 * of at most 5 MB because it is embedded in a printed PDF — SVG is not accepted,
 * and the magic bytes are verified so a renamed file cannot slip through.
 */

export const CV_PHOTO_BUCKET = "cv_photos";
export const CV_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

export class CvPhotoError extends Error {}

/** Magic-byte sniff — returns the real extension or null when unrecognised. */
async function sniff(file: File): Promise<string | null> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "jpg";
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) return "png";
  // RIFF....WEBP
  if (
    head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 &&
    head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50
  ) {
    return "webp";
  }
  return null;
}

export async function uploadCvPhoto(file: File): Promise<string> {
  if (!ALLOWED_MIME.has(file.type)) throw new CvPhotoError("PHOTO_TYPE_INVALID");
  if (file.size <= 0) throw new CvPhotoError("PHOTO_EMPTY");
  if (file.size > CV_PHOTO_MAX_BYTES) throw new CvPhotoError("PHOTO_TOO_LARGE");

  const ext = await sniff(file);
  if (!ext) throw new CvPhotoError("PHOTO_CONTENT_INVALID");

  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabaseAdmin.storage
    .from(CV_PHOTO_BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw new CvPhotoError(`PHOTO_UPLOAD_FAILED: ${error.message}`);

  return supabaseAdmin.storage.from(CV_PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

/**
 * Best-effort removal of a previously uploaded photo so replacing a picture does
 * not leak storage. Only objects inside our own bucket are ever touched.
 */
export async function removeCvPhoto(url: string): Promise<void> {
  const marker = `/object/public/${CV_PHOTO_BUCKET}/`;
  const index = url.indexOf(marker);
  if (index === -1) return;
  const path = url.slice(index + marker.length).split("?")[0];
  if (!path) return;
  try {
    await supabaseAdmin.storage.from(CV_PHOTO_BUCKET).remove([path]);
  } catch {
    // ignore — hygiene only
  }
}