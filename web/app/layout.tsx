import type { Metadata } from "next";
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

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
