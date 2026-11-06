import { ImageResponse } from "next/og";

export const alt = "BaliKerja — Lowongan Kerja di Bali (Loker Bali)";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const logoUrl =
  "https://gahusuyqowyruuxinbcl.supabase.co/storage/v1/object/public/logos/02237abf-6baf-4c55-89a2-e253d2101760.png";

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
          padding: 48,
          gap: 20,
          background: "linear-gradient(135deg, #0f766e 0%, #0d9488 45%, #134e4a 100%)",
          color: "#fff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: 500,
            height: 210,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 28,
            background: "#fff",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders through Satori, not Next's image pipeline. */}
          <img
            src={logoUrl}
            alt="BaliKerja"
            style={{ width: 440, height: 188, objectFit: "contain" }}
          />
        </div>
        <div
          style={{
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
            fontSize: 26,
            textAlign: "center",
            opacity: 0.85,
          }}
        >
          Loker Bali terbaru — hospitality, F&amp;B, IT &amp; lebih banyak · Gratis untuk pencari kerja
        </div>
        <div
          style={{
            display: "flex",
            padding: "10px 24px",
            borderRadius: 999,
            background: "rgba(255, 255, 255, 0.16)",
            fontSize: 22,
            fontWeight: 600,
          }}
        >
          bali-kerja.com
        </div>
      </div>
    ),
    size
  );
}
