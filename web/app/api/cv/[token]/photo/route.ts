import { NextResponse, type NextRequest } from "next/server";
import { getCvDocumentByToken, isCvAccessExpired } from "@/lib/cv/repository";
import { CvPhotoError, removeCvPhoto, uploadCvPhoto } from "@/lib/cv/photo";

/**
 * POST /api/cv/[token]/photo — upload the optional profile photo
 * (docs/BALI_KERJA_CV_MAKER_SPEC.md §5).
 *
 * Body: FormData { file }. Max 5 MB, JPEG/PNG/WebP only.
 * Returns { ok: true, url } — the editor writes that URL into its state and the
 * normal autosave persists it, so there is a single write path for CV data.
 *
 * The replaced photo is deleted afterwards so repeated uploads cannot leak
 * storage. The token is the credential, and uploads are throttled per token.
 */

const uploads = new Map<string, { count: number; resetAt: number }>();
const MAX_UPLOADS = 12;
const WINDOW_MS = 60 * 60 * 1000;

function rateLimited(token: string): boolean {
  const now = Date.now();
  const entry = uploads.get(token);
  if (!entry || entry.resetAt < now) {
    uploads.set(token, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_UPLOADS;
}

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const doc = await getCvDocumentByToken(token);
  if (!doc) return bad("CV_NOT_FOUND", 404);
  // Paid access window (migration 021): expired links cannot upload either.
  if (isCvAccessExpired(doc)) return bad("CV_ACCESS_EXPIRED", 410);
  if (rateLimited(token)) return bad("RATE_LIMITED", 429);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bad("INVALID_FORM");
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return bad("FILE_REQUIRED");

  const data = doc.data as { basics?: { photo?: { url?: string } } } | null;
  const previousUrl = String(data?.basics?.photo?.url ?? "");

  try {
    const url = await uploadCvPhoto(file);
    if (previousUrl && previousUrl !== url) await removeCvPhoto(previousUrl);
    return NextResponse.json({ ok: true, url });
  } catch (err) {
    if (err instanceof CvPhotoError) {
      const status = err.message === "PHOTO_TOO_LARGE" ? 413 : 400;
      return bad(err.message, status);
    }
    return bad("PHOTO_UPLOAD_FAILED", 500);
  }
}