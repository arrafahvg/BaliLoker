"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n/context";

/**
 * Keyword-rich, fully indexable informational section shown at the bottom of
 * the homepage (§16 preserves the main section order — this sits just before
 * the footer).
 *
 * Why: Google and AI assistants (Gemini, ChatGPT) answer queries such as
 * "lowongan kerja di Bali" or "loker Bali" by scanning real, crawlable text.
 * This block deliberately uses those natural-language phrases with useful,
 * factual copy plus strong internal links so the site is understood as a
 * Bali-focused job portal. It reads the active language from LanguageProvider
 * so it switches when the user toggles the language selector.
 */
export default function SeoContentSection() {
  const { lang } = useLang();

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

            <div className="mt-8 border-t border-border/60 pt-6">
              <h3 className="font-heading text-lg font-semibold text-foreground">
                Frequently Asked Questions about Bali Jobs
              </h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border/60 bg-background/50 p-4">
                  <h4 className="font-medium text-foreground">Where can I find the latest jobs in Bali?</h4>
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    BaliKerja curates open positions across Denpasar, Badung, Gianyar, and all Bali regencies, updated daily from verified businesses.
                  </p>
                </div>
                <div className="rounded-lg border border-border/60 bg-background/50 p-4">
                  <h4 className="font-medium text-foreground">Is it free to apply for jobs in BaliKerja?</h4>
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    Yes, 100% free for job seekers. No account registration is required; you apply directly to employers via WhatsApp, email, or application link.
                  </p>
                </div>
                <div className="rounded-lg border border-border/60 bg-background/50 p-4">
                  <h4 className="font-medium text-foreground">What types of jobs are most in demand in Bali?</h4>
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    The most popular sectors include hospitality &amp; villas, restaurants &amp; cafés (barista, cook, waiter), retail, office administration, and the digital &amp; IT industry.
                  </p>
                </div>
                <div className="rounded-lg border border-border/60 bg-background/50 p-4">
                  <h4 className="font-medium text-foreground">How can a company post a job vacancy in Bali?</h4>
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    Businesses and employers can post a vacancy directly through the Post a Job menu — a fast process at an affordable price to reach local Bali talent.
                  </p>
                </div>
              </div>
            </div>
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
            informasi <strong>loker Bali</strong> dan <strong>lowongan kerja Bali</strong> terbaru dari berbagai perusahaan terverifikasi di seluruh pulau.
            Mulai dari perhotelan (hospitality &amp; pariwisata), restoran &amp; kafe (F&amp;B), teknologi &amp; IT, retail, desain kreatif,
            hingga administrasi dan staf kantor. Setiap lowongan sudah diperiksa tim admin sebelum
            tayang, dan Anda bisa melamar langsung lewat WhatsApp, email, atau tautan resmi
            pemberi kerja. Gratis 100% untuk seluruh pencari kerja, tanpa registrasi akun.
          </p>
          <p>
            Peluang kerja dan info <strong>lowongan Bali</strong> paling banyak tersedia di{" "}
            <Link href="/locations/badung" className="font-medium text-primary hover:underline">Badung (Canggu, Seminyak, Kuta, Jimbaran)</Link>,{" "}
            <Link href="/locations/denpasar" className="font-medium text-primary hover:underline">Denpasar</Link>,{" "}
            <Link href="/locations/gianyar" className="font-medium text-primary hover:underline">Gianyar / Ubud</Link>,{" "}
            <Link href="/locations/buleleng" className="font-medium text-primary hover:underline">Buleleng / Singaraja</Link>, serta{" "}
            <Link href="/categories/hospitality-tourism" className="font-medium text-primary hover:underline">sektor perhotelan &amp; hospitality Bali</Link>. Lowongan baru
            ditambahkan setiap hari, dan Anda bisa memfilter berdasarkan lokasi wilayah, kategori spesialisasi,
            tipe pekerjaan (full-time, part-time, freelance), dan rentang gaji bulanan.
          </p>
          <p>
            Sedang mencari karir baru?{" "}
            <Link href="/jobs" className="font-medium text-primary hover:underline">Lihat semua lowongan kerja di Bali</Link>, telusuri per{" "}
            <Link href="/categories" className="font-medium text-primary hover:underline">kategori pekerjaan</Link>, atau jelajahi loker per{" "}
            <Link href="/locations/badung" className="font-medium text-primary hover:underline">wilayah dan kabupaten di Bali</Link>. Ingin memasang lowongan?{" "}
            <Link href="/post-job" className="font-medium text-primary hover:underline">Pasang loker dengan harga murah</Link> dan jangkau pencari kerja lokal Bali. Baca{" "}
            <Link href="/guide" className="font-medium text-primary hover:underline">panduan singkat</Link> untuk memulai.
          </p>

          <div className="mt-8 border-t border-border/60 pt-6">
            <h3 className="font-heading text-lg font-semibold text-foreground sm:text-xl">
              Pertanyaan Umum Seputar Loker &amp; Lowongan Kerja di Bali (FAQ)
            </h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-border/60 bg-background/50 p-4">
                <h4 className="font-medium text-foreground">Di mana mencari info loker Bali dan lowongan kerja Bali terbaru?</h4>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  Anda dapat menemukan lowongan kerja Bali dan info loker Bali terbaru setiap hari di BaliKerja (bali-kerja.com), mencakup area Denpasar, Badung (Canggu, Seminyak, Kuta), Gianyar (Ubud), hingga Buleleng.
                </p>
              </div>
              <div className="rounded-lg border border-border/60 bg-background/50 p-4">
                <h4 className="font-medium text-foreground">Apakah melamar lowongan kerja di BaliKerja dipungut biaya?</h4>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  Tidak. Melamar pekerjaan di BaliKerja 100% gratis untuk semua pencari kerja, tanpa dipungut biaya apapun dan tanpa wajib registrasi. Pelamar langsung terhubung ke kontak resmi HRD perusahaan via WhatsApp atau email.
                </p>
              </div>
              <div className="rounded-lg border border-border/60 bg-background/50 p-4">
                <h4 className="font-medium text-foreground">Lowongan apa saja yang paling banyak dicari di Bali?</h4>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  Sektor paling diminati meliputi perhotelan &amp; villa (hospitality), restoran &amp; kafe (barista, cook, waiter), retail, administrasi kantor, serta industri digital dan IT.
                </p>
              </div>
              <div className="rounded-lg border border-border/60 bg-background/50 p-4">
                <h4 className="font-medium text-foreground">Bagaimana cara perusahaan memasang info loker Bali?</h4>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  Perusahaan atau pemilik usaha dapat langsung memasang lowongan melalui menu Pasang Lowongan dengan proses cepat dan harga terjangkau untuk menjangkau talenta lokal Bali.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
