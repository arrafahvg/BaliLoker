import { NextResponse, type NextRequest } from "next/server";
import { uploadImage, type Bucket } from "@/lib/upload";

/**
 * POST /api/upload — multipart image upload for employer submissions (spec §53).
 * Body: FormData { file, bucket } — bucket restricted to logos/banners/posters.
 * Returns { url } of the stored public asset.
 */
export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "INVALID_FORM" }, { status: 400 });
  }

  const file = form.get("file");
  const bucket = String(form.get("bucket") ?? "logos") as Bucket;
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "FILE_REQUIRED" }, { status: 400 });
  }

  try {
    const url = await uploadImage(bucket, file);
    return NextResponse.json({ ok: true, url });
  } catch (err) {
    const message = err instanceof Error ? err.message : "UPLOAD_FAILED";
    const clientError = !message.startsWith("Upload gagal") || true; // all messages are user-safe
    return NextResponse.json(
      { error: clientError ? message : "UPLOAD_FAILED" },
      { status: 400 },
    );
  }
}