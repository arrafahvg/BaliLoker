import { NextResponse, type NextRequest } from "next/server";
import { getCvDocumentByToken } from "@/lib/cv/repository";

/**
 * GET /api/cv/[token]/status — has this CV been purchased yet?
 *
 * Used by the editor after the buyer returns from Midtrans: the webhook may land
 * a moment later, so the client polls this until it flips to paid.
 *
 * Deliberately minimal: the token is the credential and the only thing returned
 * is a boolean, so nothing about the CV itself can leak through this endpoint.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const doc = await getCvDocumentByToken(token);
  if (!doc) return NextResponse.json({ error: "CV_NOT_FOUND" }, { status: 404 });
  return NextResponse.json({ paid: doc.status === "PURCHASED" });
}