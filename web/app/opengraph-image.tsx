import { ImageResponse } from "next/og";

export const alt = "BaliKerja — Lowongan Kerja di Bali (Loker Bali)";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Default social/share preview for pages that do not provide their own image.
 * Next.js serves this at /opengraph-image and injects it into the og:image /
 * twitter:image meta — giving every share a polished, branded thumbnail that
 * also makes AI crawlers and link previews take the site seriously.
 */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 64,
          background: "linear-gradient(135deg, #0f766e 0%, #0d9488 45%, #134e4a 100%)",
          color: "#fff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
          <span style={{ fontSize: 72, fontWeight: 800, letterSpacing: -1 }}>
            BaliKerja
          </span>
        </div>
        <div
          style={{
            marginTop: 24,
            fontSize: 40,
            fontWeight: 600,
            textAlign: "center",
            opacity: 0.95,
          }}
        >
          Lowongan Kerja di Bali
        </div>
        <div
          style={{
            marginTop: 16,
            fontSize: 26,
            textAlign: "center",
            opacity: 0.85,
          }}
        >
          Loker Bali terbaru — hospitality, F&amp;B, IT &amp; lebih banyak · Gratis untuk pencari kerja
        </div>
      </div>
    ),
    size
  );
}
