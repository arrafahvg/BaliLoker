"use client";

import { useLang } from "@/lib/i18n/context";
import PageHeader from "@/components/layout/page-header";

type Section = { title: string; body: string[] };

const TERMS_ID: Section[] = [
  {
    title: "1. Tentang Layanan",
    body: [
      "BaliKerja adalah marketplace lowongan kerja publik yang berfokus pada wilayah Bali, Indonesia. Pencari kerja dapat mengakses seluruh lowongan secara gratis tanpa registrasi.",
      "Pemberi kerja membayar biaya publikasi untuk menayangkan lowongan melalui pembayaran online (Midtrans). Setiap lowongan ditinjau oleh admin sebelum ditayangkan.",
    ],
  },
  {
    title: "2. Akun & Pendaftaran",
    body: [
      "BaliKerja tidak memerlukan pembuatan akun. Pemberi kerja menerima tautan pengelolaan (management link) privat melalui proses pemasangan lowongan — tautan ini bersifat rahasia dan menjadi tanggung jawab pemberi kerja.",
      "Jangan bagikan tautan pengelolaan kepada pihak lain. BaliKerja tidak dapat memulihkan tautan yang hilang tanpa bukti kepemilikan yang memadai.",
    ],
  },
  {
    title: "3. Lowongan & Konten",
    body: [
      "Pemberi kerja bertanggung jawab penuh atas keakuratan dan keabsahan informasi lowongan yang dikirimkan, termasuk gaji, lokasi, persyaratan, dan cara melamar.",
      "Dilarang memasang lowongan yang: menyesatkan atau fiktif, meminta pembayaran dari pencari kerja, melanggar hukum Republik Indonesia, diskriminatif, atau mengandung konten ilegal.",
      "BaliKerja berhak menolak, meminta perubahan, atau menghapus lowongan yang melanggar ketentuan ini.",
    ],
  },
  {
    title: "4. Pembayaran & Pengembalian Dana",
    body: [
      "Biaya publikasi dibayarkan di muka melalui Midtrans. Lowongan ditinjau admin setelah pembayaran berhasil.",
      "Jika lowongan ditolak admin, pembayaran dikembalikan penuh secara otomatis ke metode pembayaran asli (melalui refund Midtrans atau pembatalan transaksi).",
      "Jika lowongan disetujui dan ditayangkan, biaya tidak dapat dikembalikan. Lowongan kedaluwarsa (masa tayang berakhir) tidak memicu pengembalian dana.",
    ],
  },
  {
    title: "5. Penutupan & Pengarsipan Lowongan",
    body: [
      "Lowongan yang masa tayangnya berakhir ditandai sebagai \"Ditutup\" dan halaman detailnya tetap dapat diakses hingga 90 hari, kemudian diarsipkan dari situs publik.",
      "Pemberi kerja dapat mengakses status lowongan kapan pun melalui tautan pengelolaan.",
    ],
  },
  {
    title: "6. Batasan Tanggung Jawab",
    body: [
      "BaliKerja bertindak sebagai platform perantara dan tidak terlibat dalam proses seleksi, perekrutan, maupun hubungan kerja antara pemberi kerja dan pencari kerja.",
      "BaliKerja tidak menjamin keabsahan setiap pemberi kerja. Gunakan kehati-hatian umum saat melamar: jangan pernah mengirim pembayaran kepada pemberi kerja. Laporkan lowongan mencurigakan melalui tombol lapor.",
      "Sejauh diizinkan oleh hukum, tanggung jawab BaliKerja atas kerugian apa pun dibatasi maksimal sebesar biaya publikasi yang telah dibayarkan.",
    ],
  },
  {
    title: "7. Hukum yang Berlaku",
    body: [
      "Ketentuan ini tunduk pada hukum Republik Indonesia. Untuk pertanyaan, hubungi kami melalui halaman Kontak.",
    ],
  },
];

const TERMS_EN: Section[] = [
  {
    title: "1. About the Service",
    body: [
      "BaliKerja is a public job marketplace focused on Bali, Indonesia. Job seekers can browse all vacancies for free, with no registration.",
      "Employers pay a publication fee to list a vacancy through online payment (Midtrans). Every listing is reviewed by an administrator before it goes live.",
    ],
  },
  {
    title: "2. Accounts & Registration",
    body: [
      "BaliKerja does not require an account. Employers receive a private management link during the posting process — this link is secret and is the employer's responsibility.",
      "Do not share the management link with anyone. BaliKerja cannot recover a lost link without adequate proof of ownership.",
    ],
  },
  {
    title: "3. Job Listings & Content",
    body: [
      "Employers are fully responsible for the accuracy and legality of the information submitted, including salary, location, requirements, and application method.",
      "Prohibited listings include: misleading or fake vacancies, any posting that asks job seekers for payment, content that violates Indonesian law, discriminatory content, or illegal content of any kind.",
      "BaliKerja reserves the right to reject, request changes to, or remove any listing that violates these terms.",
    ],
  },
  {
    title: "4. Payments & Refunds",
    body: [
      "Publication fees are paid upfront through Midtrans. The listing is reviewed by an administrator after payment succeeds.",
      "If an administrator rejects the listing, the payment is automatically refunded in full to the original payment method (via Midtrans refund or transaction cancellation).",
      "Once a listing is approved and published, the fee is non-refundable. Expired listings (past their publication window) do not trigger a refund.",
    ],
  },
  {
    title: "5. Closing & Archiving Listings",
    body: [
      "Listings whose publication window has ended are marked \"Closed\"; their detail page remains publicly accessible for 90 days, after which they are archived from the public site.",
      "Employers can check a listing's status at any time via their management link.",
    ],
  },
  {
    title: "6. Limitation of Liability",
    body: [
      "BaliKerja acts as an intermediary platform and is not involved in the selection, recruitment, or employment relationship between employers and job seekers.",
      "BaliKerja does not guarantee the legitimacy of every employer. Use common sense when applying: never send money to an employer. Report suspicious listings using the report button.",
      "To the extent permitted by law, BaliKerja's total liability for any claim is limited to the publication fee actually paid.",
    ],
  },
  {
    title: "7. Governing Law",
    body: [
      "These terms are governed by the laws of the Republic of Indonesia. For questions, contact us via the Contact page.",
    ],
  },
];

const PRIVACY_ID: Section[] = [
  {
    title: "1. Data yang Kami Kumpulkan",
    body: [
      "Dari pemberi kerja: nama perusahaan, deskripsi lowongan, rentang gaji, nama/email/telepon kontak, situs web/Instagram perusahaan, dan logo (opsional).",
      "Dari pencari kerja: tidak ada data pribadi yang wajib — tanpa registrasi, tanpa akun. Lamaran dikirim langsung ke pemberi kerja (WhatsApp/email) dan tidak melewati server kami.",
      "Data teknis terbatas: alamat IP (untuk pembatasan laju spam) dan laporan lowongan yang Anda kirim.",
    ],
  },
  {
    title: "2. Pembayaran",
    body: [
      "Pembayaran diproses oleh Midtrans (penyedia pembayaran pihak ketiga). Kami tidak pernah menyimpan nomor kartu atau kredensial pembayaran Anda — hanya status transaksi dan ID pesanan.",
    ],
  },
  {
    title: "3. Penggunaan Data",
    body: [
      "Data kontak pemberi kerja ditampilkan pada lowongan agar pencari kerja dapat melamar, dan digunakan admin untuk verifikasi lowongan.",
      "Kami tidak menjual atau membagikan data pribadi kepada pihak ketiga untuk pemasaran.",
    ],
  },
  {
    title: "4. Penyimpanan & Retensi",
    body: [
      "Lowongan yang ditutup tetap terlihat di situs publik hingga 90 hari, kemudian diarsipkan. Data transaksi disimpan untuk keperluan pembukuan dan rekonsiliasi pembayaran.",
      "Anda dapat meminta penghapusan data kontak perusahaan dengan menghubungi kami.",
    ],
  },
  {
    title: "5. Keamanan",
    body: [
      "Akses admin dilindungi autentikasi dan pembatasan peran. Koneksi terenkripsi (HTTPS). Tautan pengelolaan lowongan menggunakan token acak yang sulit ditebak.",
    ],
  },
  {
    title: "6. Hak Anda & Kontak",
    body: [
      "Anda dapat meminta akses, koreksi, atau penghapusan data pribadi Anda dengan menghubungi kami melalui halaman Kontak.",
    ],
  },
];

const PRIVACY_EN: Section[] = [
  {
    title: "1. Data We Collect",
    body: [
      "From employers: company name, job description, salary range, contact name/email/phone, company website/Instagram, and optional logo.",
      "From job seekers: no personal data is required — no registration, no account. Applications go directly to the employer (WhatsApp/email) and never pass through our servers.",
      "Limited technical data: IP address (for spam rate-limiting) and any job reports you submit.",
    ],
  },
  {
    title: "2. Payments",
    body: [
      "Payments are processed by Midtrans (a third-party payment provider). We never store your card numbers or payment credentials — only the transaction status and order ID.",
    ],
  },
  {
    title: "3. How Data Is Used",
    body: [
      "Employer contact details are shown on the listing so job seekers can apply, and are used by administrators to verify listings.",
      "We do not sell or share personal data with third parties for marketing.",
    ],
  },
  {
    title: "4. Storage & Retention",
    body: [
      "Closed listings remain visible on the public site for 90 days, then are archived. Transaction data is retained for bookkeeping and payment reconciliation.",
      "You may request deletion of company contact data by contacting us.",
    ],
  },
  {
    title: "5. Security",
    body: [
      "Admin access is protected by authentication and role restrictions. All connections are encrypted (HTTPS). Job management links use unguessable random tokens.",
    ],
  },
  {
    title: "6. Your Rights & Contact",
    body: [
      "You may request access to, correction of, or deletion of your personal data by contacting us via the Contact page.",
    ],
  },
];

const FAQ_ID: Section[] = [
  {
    title: "Apakah BaliKerja gratis?",
    body: [
      "Ya, 100% gratis untuk pencari kerja — tanpa registrasi, tanpa akun. Anda langsung melamar ke pemberi kerja via WhatsApp atau email.",
    ],
  },
  {
    title: "Berapa biaya pasang lowongan?",
    body: [
      "Paket dimulai dari Rp5.000 dengan masa tayang 30 hari. Ada juga paket unggulan untuk visibilitas lebih. Lihat semua paket di halaman Pasang Lowongan.",
    ],
  },
  {
    title: "Berapa lama lowongan tayang?",
    body: [
      "Setelah disetujui admin, lowongan tayang sesuai durasi paket (umumnya 30 hari). Setelah masa tayang berakhir, lowongan ditandai \"Ditutup\" dan tetap dapat dilihat di halaman detailnya hingga 90 hari.",
    ],
  },
  {
    title: "Apakah dana dikembalikan jika lowongan ditolak?",
    body: [
      "Ya. Jika admin menolak lowongan Anda, pembayaran dikembalikan penuh secara otomatis ke metode pembayaran asli. Jika lowongan disetujui dan tayang, biaya tidak dapat dikembalikan.",
    ],
  },
  {
    title: "Kapan lowongan saya ditayangkan?",
    body: [
      "Admin meninjau setiap lowongan yang dibayar, umumnya dalam hitungan jam setelah pembayaran. Anda bisa memantau statusnya kapan pun lewat tautan pengelolaan yang Anda terima setelah memasang lowongan.",
    ],
  },
  {
    title: "Bagaimana saya tahu lowongan ini asli?",
    body: [
      "Semua lowongan ditinjau admin sebelum tayang, dan lowongan yang melanggar aturan ditolak. Tetap gunakan kehati-hatian: pemberi kerja sungguhan tidak akan meminta Anda membayar untuk melamar. Gunakan tombol \"Lapor\" jika menemukan lowongan mencurigakan.",
    ],
  },
  {
    title: "Saya kehilangan tautan pengelolaan, bagaimana?",
    body: [
      "Hubungi kami melalui halaman Kontak dengan menyertakan email dan nomor telepon yang Anda gunakan saat memasang lowongan, serta judul lowongannya.",
    ],
  },
];

const FAQ_EN: Section[] = [
  {
    title: "Is BaliKerja free?",
    body: [
      "Yes, 100% free for job seekers — no registration, no account. You apply directly to the employer via WhatsApp or email.",
    ],
  },
  {
    title: "How much does it cost to post a job?",
    body: [
      "Packages start from IDR 5,000 with a 30-day listing window. Featured packages are available for extra visibility. See all packages on the Post a Job page.",
    ],
  },
  {
    title: "How long is a job listed?",
    body: [
      "After admin approval, the listing runs for the package duration (usually 30 days). When the window ends, the listing is marked \"Closed\" and stays viewable on its detail page for 90 days.",
    ],
  },
  {
    title: "Do I get a refund if my job is rejected?",
    body: [
      "Yes. If an administrator rejects your listing, the payment is automatically refunded in full to the original payment method. Once approved and published, the fee is non-refundable.",
    ],
  },
  {
    title: "When will my job go live?",
    body: [
      "Admins review every paid listing, usually within hours of payment. You can track the status any time via the management link you received when posting.",
    ],
  },
  {
    title: "How do I know a job is legitimate?",
    body: [
      "Every listing is reviewed by an administrator before it goes live, and rule-breaking listings are rejected. Still, be careful: a real employer will never ask you to pay to apply. Use the \"Report\" button if a listing looks suspicious.",
    ],
  },
  {
    title: "I lost my management link — what now?",
    body: [
      "Contact us via the Contact page with the email and phone number you used when posting, plus the job title.",
    ],
  },
];

export type LegalDoc = "terms" | "privacy" | "faq";

const META: Record<LegalDoc, { id: { title: string; subtitle: string }; en: { title: string; subtitle: string } }> = {
  terms: {
    id: { title: "Syarat & Ketentuan", subtitle: "Ketentuan penggunaan layanan BaliKerja" },
    en: { title: "Terms & Conditions", subtitle: "Terms of use for the BaliKerja service" },
  },
  privacy: {
    id: { title: "Kebijakan Privasi", subtitle: "Bagaimana kami mengumpulkan dan melindungi data Anda" },
    en: { title: "Privacy Policy", subtitle: "How we collect and protect your data" },
  },
  faq: {
    id: { title: "Pertanyaan Umum", subtitle: "Jawaban untuk pertanyaan yang sering diajukan" },
    en: { title: "FAQ", subtitle: "Answers to frequently asked questions" },
  },
};

export default function LegalView({ doc }: { doc: LegalDoc }) {
  const { lang } = useLang();
  const sections =
    doc === "terms"
      ? lang === "id"
        ? TERMS_ID
        : TERMS_EN
      : doc === "privacy"
        ? lang === "id"
          ? PRIVACY_ID
          : PRIVACY_EN
        : lang === "id"
          ? FAQ_ID
          : FAQ_EN;
  const meta = META[doc][lang === "id" ? "id" : "en"];

  return (
    <>
      <PageHeader title={meta.title} subtitle={meta.subtitle} />
      <div className="container-page py-10">
        <div className="mx-auto max-w-2xl space-y-8">
          <p className="text-xs text-muted-foreground">
            {lang === "id" ? "Terakhir diperbarui: September 2026" : "Last updated: September 2026"}
          </p>
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="font-heading text-lg font-bold text-foreground">{section.title}</h2>
              <div className="mt-2 space-y-2">
                {section.body.map((p, i) => (
                  <p key={i} className="text-sm leading-relaxed text-muted-foreground">{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
