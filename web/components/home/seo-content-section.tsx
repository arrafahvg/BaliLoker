import { cookies } from "next/headers";
import Link from "next/link";
import type { Lang } from "@/types";

/**
 * Keyword-rich, fully indexable informational section shown at the bottom of
 * the homepage (§16 preserves the main section order — this sits just before
 * the footer).
 *
 * Why: Google and AI assistants (Gemini, ChatGPT) answer queries such as
 * "lowongan kerja di Bali" or "loker Bali" by scanning real, crawlable text.
 * This block deliberately uses those natural-language phrases with useful,
 * factual copy plus strong internal links so the site is understood as a
 * Bali-focused job portal. It mirrors the cookie-selected language, defaulting
 * to Indonesian (the primary market).
 */
export default async function SeoContentSection() {
  const lang = ((await cookies()).get("balikerja_lang")?.value === "en" ? "en" : "id") as Lang;

  if (lang === "en") {
    return (
      <section className="border-t border-border bg-gradient-to-b from-background via-background to-secondary/25">
        <div className="container-page py-10 sm:py-14">
          <div className="mx-auto max-w-5xl space-y-5 text-sm leading-relaxed text-muted-foreground sm:text-base">
            <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Jobs in Bali: Find New Job Vacancies Every Day
            </h2>
            <p>
              BaliKerja is a public job portal for Bali that lists the latest job vacancies
              (loker Bali) across the island. From hospitality and tourism to F&amp;B,
              IT, retail, design and more, employers post their open positions and you
              can apply directly via WhatsApp, email or the employer&apos;s link, free of
              charge and without the need to register.
            </p>
            <p>
              Most opportunities are concentrated in{" "}
              <Link href="/locations/badung" className="font-medium text-primary hover:underline">Badung (Canggu, Seminyak, Kuta)</Link>,{" "}
              <Link href="/locations/denpasar" className="font-medium text-primary hover:underline">Denpasar</Link>,{" "}
              <Link href="/locations/gianyar" className="font-medium text-primary hover:underline">Gianyar / Ubud</Link>,{" "}
              <Link href="/locations/buleleng" className="font-medium text-primary hover:underline">Buleleng</Link> and{" "}
              <Link href="/categories/hospitality-tourism" className="font-medium text-primary hover:underline">Bali&apos;s hospitality industry</Link>. Every listing is
              reviewed by our team before it goes live, and new jobs are added daily.
            </p>
            <p>
              Looking for a role?{" "}
              <Link href="/jobs" className="font-medium text-primary hover:underline">Browse all jobs in Bali</Link> or filter by your industry through the{" "}
              <Link href="/categories" className="font-medium text-primary hover:underline">job categories</Link>. Hiring?{" "}
              <Link href="/post-job" className="font-medium text-primary hover:underline">Post a job at a cheap price</Link> and reach local talent. See our{" "}
              <Link href="/guide" className="font-medium text-primary hover:underline">quick guide</Link> to get started.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="border-t border-border bg-gradient-to-b from-background via-background to-secondary/25">
      <div className="container-page py-10 sm:py-14">
        <div className="mx-auto max-w-5xl space-y-5 text-sm leading-relaxed text-muted-foreground sm:text-base">
          <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Lowongan Kerja di Bali: Cari Loker Bali Terbaru Setiap Hari
          </h2>
          <p>
            BaliKerja adalah portal lowongan kerja publik untuk Bali yang menghimpun
            lowongan kerja (loker) terbaru dari berbagai perusahaan di seluruh pulau.
            Mulai dari hospitality &amp; pariwisata, F&amp;B, IT, retail, desain kreatif,
            hingga pekerjaan kantoran. Setiap lowongan sudah diperiksa admin sebelum
            tayang, dan Anda bisa melamar langsung lewat WhatsApp, email, atau tautan
            pemberi kerja. Gratis 100% untuk pencari kerja, tanpa registrasi.
          </p>
          <p>
            Lowongan kerja paling banyak tersedia di{" "}
            <Link href="/locations/badung" className="font-medium text-primary hover:underline">Badung (Canggu, Seminyak, Kuta)</Link>,{" "}
            <Link href="/locations/denpasar" className="font-medium text-primary hover:underline">Denpasar</Link>,{" "}
            <Link href="/locations/gianyar" className="font-medium text-primary hover:underline">Gianyar / Ubud</Link>,{" "}
            <Link href="/locations/buleleng" className="font-medium text-primary hover:underline">Buleleng</Link>, serta{" "}
            <Link href="/categories/hospitality-tourism" className="font-medium text-primary hover:underline">sektor hospitality di Bali</Link>. Lowongan baru
            ditambahkan setiap hari, dan Anda bisa memfilter berdasarkan lokasi, kategori,
            tipe pekerjaan, dan rentang gaji.
          </p>
          <p>
            Sedang mencari kerja?{" "}
            <Link href="/jobs" className="font-medium text-primary hover:underline">Lihat semua lowongan kerja di Bali</Link>, telusuri per{" "}
            <Link href="/categories" className="font-medium text-primary hover:underline">kategori pekerjaan</Link>, atau jelajahi lowongan per{" "}
            <Link href="/locations/badung" className="font-medium text-primary hover:underline">wilayah dan kabupaten di Bali</Link>. Ingin memasang lowongan?{" "}
            <Link href="/post-job" className="font-medium text-primary hover:underline">Pasang dengan harga murah</Link> dan jangkau pencari kerja lokal. Baca{" "}
            <Link href="/guide" className="font-medium text-primary hover:underline">panduan singkat</Link> untuk memulai.
          </p>
        </div>
      </div>
    </section>
  );
}
