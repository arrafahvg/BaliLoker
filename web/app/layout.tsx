import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { Lang } from "@/types";
import "./globals.css";
import Providers from "@/components/providers";

export const metadata: Metadata = {
  title: {
    default: "BaliKerja — Lowongan Kerja di Bali",
    template: "%s · BaliKerja",
  },
  description: "Temukan lowongan kerja terbaru di Bali. Gratis untuk pencari kerja, pasang lowongan mulai Rp5.000.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  alternates: {
    canonical: "/",
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // The language cookie is shared between server and client, so the first
  // client render always matches the server HTML (prevents hydration mismatch).
  const lang = ((await cookies()).get("balikerja_lang")?.value === "en" ? "en" : "id") as Lang;
  return (
    <html lang={lang}>
      <body className="antialiased">
        <Providers initialLang={lang}>{children}</Providers>
      </body>
    </html>
  );
}
