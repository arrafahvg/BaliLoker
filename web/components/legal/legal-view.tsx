"use client";

import { useLang } from "@/lib/i18n/context";
import PageHeader from "@/components/layout/page-header";
import type { Section, LegalContent } from "@/lib/legal-parse";

export type { Section, LegalContent };

export const TERMS_ID: Section[] = [
  {
    title: "1. Definisi",
    body: [
      "\"Platform\", \"kami\", atau \"BaliKerja\" adalah situs web BaliKerja (termasuk domain dan subdomainnya) yang menghubungkan pemberi kerja dengan pencari kerja di wilayah Bali, Indonesia.",
      "\"Pemberi Kerja\" adalah individu atau badan usaha yang memasang lowongan kerja di Platform. \"Pencari Kerja\" adalah individu yang mengakses atau melamar lowongan melalui Platform.",
      "\"Link Kelola Lowongan\" adalah tautan privat yang diberikan kepada Pemberi Kerja untuk mengelola lowongan dan melihat data pelamar.",
    ],
  },
  {
    title: "2. Penggunaan Layanan",
    body: [
      "Pencari Kerja dapat mengakses dan melamar lowongan secara gratis tanpa registrasi. Layanan berbayar hanya berlaku untuk Pemberi Kerja yang memasang lowongan.",
      "Dengan menggunakan Platform, Anda menyatakan setidaknya berusia 17 tahun dan memiliki kapasitas hukum untuk mengikatkan diri pada ketentuan ini.",
      "Anda setuju untuk tidak menggunakan Platform untuk tujuan yang melanggar hukum, menyesatkan, atau merugikan pengguna lain.",
    ],
  },
  {
    title: "3. Pemasangan Lowongan & Proses Moderasi",
    body: [
      "Sebelum lowongan ditayangkan, Pemberi Kerja wajib mengisi formulir pemasangan lengkap, menyelesaikan pembayaran, dan mencentang persetujuan Syarat & Ketentuan. Lowongan yang telah dibayar masuk ke antrean moderasi admin.",
      "BaliKerja berhak menyetujui, meminta perubahan, atau menolak lowongan apa pun demi menjaga kualitas dan keamanan Platform. Lowongan yang ditolak akan dana dikembalikan penuh (lihat bagian 6).",
      "Pemberi Kerja bertanggung jawab penuh atas keakuratan, keabsahan, dan legalitas informasi lowongan, termasuk gaji, lokasi, persyaratan, dan metode lamaran. Lowongan harus untuk posisi yang benar-benar tersedia.",
    ],
  },
  {
    title: "4. Larangan Konten Lowongan",
    body: [
      "Dilarang memasang lowongan yang: fiktif atau menyesatkan; meminta pembayaran, deposit, atau pembelian produk dari pencari kerja dalam bentuk apa pun; melanggar hukum Republik Indonesia; diskriminatif berdasarkan SARA, jenis kelamin, atau status disabilitas; melibatkan pekerja di bawah umur; atau mengandung skema multi-level marketing / penghasilan cepat tanpa pekerjaan jelas.",
      "Pelanggaran dapat berakibat penolakan lowongan tanpa refund (jika terbukti penipuan), penghapusan lowongan yang sedang tayang, dan pemblokiran dari Platform.",
    ],
  },
  {
    title: "5. Link Kelola Lowongan & Data Pelamar",
    body: [
      "Tautan pengelolaan bersifat rahasia dan menjadi satu-satunya akses Pemberi Kerja untuk mengelola lowongan serta melihat daftar pelamar. Tautan ini dikirim ke email yang didaftarkan saat pemasangan — Pemberi Kerja wajib memastikan email yang dimasukkan benar.",
      "Pemberi Kerja bertanggung jawab menjaga kerahasiaan tautan. Siapa pun yang memiliki tautan dapat mengakses data pelamar, termasuk CV. BaliKerja tidak bertanggung jawab atas penyalahgunaan akibat kelalaian Pemberi Kerja.",
      "Pemberi Kerja hanya boleh menggunakan data pelamar (nama, kontak, CV) untuk keperluan rekrutmen lowongan terkait, dan wajib mematuhi UU Perlindungan Data Pribadi (UU PDP) dalam mengelolanya. Data tidak boleh dijual atau dibagikan kepada pihak ketiga.",
    ],
  },
  {
    title: "6. Pembayaran & Pengembalian Dana",
    body: [
      "Biaya publikasi lowongan dihitung berdasarkan paket yang dipilih saat pemasangan dan dibayarkan di muka melalui mitra pembayaran Midtrans. Instruksi pembayaran berlaku selama 24 jam sejak transaksi dibuat; transaksi yang tidak dibayar dalam periode tersebut kedaluwarsa dan harus dibuat ulang.",
      "Jika lowongan ditolak admin, pembayaran dikembalikan penuh secara otomatis ke metode pembayaran asli melalui mekanisme refund/pembatalan Midtrans.",
      "Setelah lowongan disetujui dan ditayangkan, biaya publikasi tidak dapat dikembalikan dalam kondisi apa pun, termasuk lowongan yang dihentikan lebih awal oleh Pemberi Kerja, lowongan yang kedaluwarsa secara alami, atau lowongan yang dihapus karena pelanggaran setelah tayang.",
    ],
  },
  {
    title: "7. Masa Tayang & Pengarsipan Lowongan",
    body: [
      "Masa tayang lowongan mengikuti durasi paket yang dipilih. Setelah masa tayang berakhir, lowongan ditandai \"Ditutup\" dan halaman detailnya masih dapat diakses publik selama 90 hari, kemudian diarsipkan secara otomatis dari situs.",
      "Pemberi Kerja dapat memeriksa status lowongan kapan pun melalui Link Kelola Lowongan.",
    ],
  },
  {
    title: "8. Peran BaliKerja & Batasan Tanggung Jawab",
    body: [
      "BaliKerja bertindak semata-mata sebagai perantara (marketplace) iklan lowongan dan tidak terlibat dalam proses seleksi, wawancara, maupun hubungan kerja antara Pemberi Kerja dan Pencari Kerja. Tidak ada hubungan kerja, kemitraan, atau keterwakilan apa pun antara BaliKerja dengan Pemberi Kerja.",
      "Meskipun setiap lowongan melalui proses moderasi, BaliKerja tidak menjamin keabsahan penuh setiap Pemberi Kerja maupun keberhasilan mendapatkan pekerjaan. Pencari Kerja dianjurkan berhati-hati: pemberi kerja sungguhan tidak akan pernah meminta pembayaran untuk melamar. Laporkan lowongan mencurigakan melalui tombol \"Lapor\".",
      "Sejauh diizinkan oleh hukum yang berlaku, total tanggung jawab BaliKerja atas kerugian apa pun dibatasi maksimal sebesar biaya publikasi yang telah dibayarkan oleh Pemberi Kerja dalam 12 bulan terakhir.",
      "Platform disediakan \"sebagaimana adanya\". BaliKerja tidak menjamin layanan bebas gangguan dan dapat mengubah, menghentikan sementara, atau menghentikan fitur tertentu dengan atau tanpa pemberitahuan.",
    ],
  },
  {
    title: "9. Penangguhan & Pengakhiran",
    body: [
      "BaliKerja berhak membatasi, menangguhkan, atau menghentikan akses pengguna yang melanggar ketentuan ini, menipu, atau membahayakan pengguna lain, tanpa ganti rugi.",
    ],
  },
  {
    title: "10. Perubahan Ketentuan",
    body: [
      "BaliKerja dapat memperbarui ketentuan ini dari waktu ke waktu. Versi terbaru selalu tersedia di halaman ini, dan penggunaan Platform berkelanjutan dianggap sebagai persetujuan terhadap versi terbaru.",
    ],
  },
  {
    title: "11. Hukum yang Berlaku & Kontak",
    body: [
      "Ketentuan ini diatur dan ditafsirkan berdasarkan hukum Republik Indonesia. Sengketakan diselesaikan secara musyawarah; bila tidak tercapai, tunduk pada yurisdiksi pengadilan Indonesia.",
      "Pertanyaan mengenai ketentuan ini dapat disampaikan melalui halaman Kontak atau kontak resmi yang tercantum di situs.",
    ],
  },
];

export const TERMS_EN: Section[] = [
  {
    title: "1. Definitions",
    body: [
      "\"Platform\", \"we\", or \"BaliKerja\" means the BaliKerja website (including its domains and subdomains) that connects employers with job seekers in Bali, Indonesia.",
      "\"Employer\" means an individual or entity that posts a vacancy on the Platform. \"Job Seeker\" means an individual who accesses or applies to vacancies through the Platform.",
      "\"Manage Job Link\" means the private link given to the Employer to manage a listing and view applicant data.",
    ],
  },
  {
    title: "2. Use of the Service",
    body: [
      "Job Seekers can browse and apply to vacancies for free, with no registration. Paid services apply only to Employers posting vacancies.",
      "By using the Platform, you confirm that you are at least 17 years old and have the legal capacity to be bound by these terms.",
      "You agree not to use the Platform for any unlawful, misleading, or harmful purpose.",
    ],
  },
  {
    title: "3. Posting Listings & Moderation",
    body: [
      "Before a listing goes live, the Employer must complete the posting form, complete payment, and check the box agreeing to these Terms & Conditions. Paid listings enter the admin moderation queue.",
      "BaliKerja may approve, request changes to, or reject any listing to keep the Platform safe and high quality. Rejected listings receive a full refund (see section 6).",
      "Employers are fully responsible for the accuracy, legitimacy, and legality of the listing information, including salary, location, requirements, and application method. Listings must be for genuinely available positions.",
    ],
  },
  {
    title: "4. Prohibited Listing Content",
    body: [
      "Prohibited listings include: fake or misleading vacancies; any posting that asks job seekers for payment, a deposit, or product purchases; content violating Indonesian law; discrimination based on ethnicity, religion, gender, or disability; child labor; or MLM / get-rich-quick schemes with no clear job.",
      "Violations may result in rejection without refund (in proven fraud cases), removal of a live listing, and blocking from the Platform.",
    ],
  },
  {
    title: "5. Manage Job Link & Applicant Data",
    body: [
      "The management link is secret and is the Employer's only access to manage the listing and view the applicant list. It is sent to the email registered during posting — Employers must make sure the email entered is correct.",
      "Employers are responsible for keeping the link confidential. Anyone holding the link can access applicant data, including CVs. BaliKerja is not liable for misuse caused by the Employer's negligence.",
      "Employers may use applicant data (name, contact, CV) only for recruiting for the related vacancy, and must comply with the Indonesian Personal Data Protection Law (UU PDP). Data must not be sold or shared with third parties.",
    ],
  },
  {
    title: "6. Payments & Refunds",
    body: [
      "Publication fees follow the package chosen at posting and are paid upfront through our payment partner Midtrans. Payment instructions are valid for 24 hours from transaction creation; unpaid transactions expire and must be recreated.",
      "If an administrator rejects the listing, the payment is automatically refunded in full to the original payment method (via Midtrans refund or transaction cancellation).",
      "Once a listing is approved and published, the fee is non-refundable under any circumstance, including early termination by the Employer, natural expiration, or removal for post-publication violations.",
    ],
  },
  {
    title: "7. Listing Duration & Archiving",
    body: [
      "A listing runs for the duration of the chosen package. After the window ends, the listing is marked \"Closed\"; its detail page remains publicly accessible for 90 days, after which it is automatically archived from the site.",
      "Employers can check a listing's status at any time via their Manage Job Link.",
    ],
  },
  {
    title: "8. Role of BaliKerja & Limitation of Liability",
    body: [
      "BaliKerja acts solely as an intermediary job-advertising marketplace and is not involved in the selection, interview, or employment relationship between Employers and Job Seekers. No employment, partnership, or agency relationship exists between BaliKerja and Employers.",
      "Although every listing passes moderation, BaliKerja does not fully guarantee the legitimacy of every Employer or the success of any job search. Job Seekers should stay alert: a genuine employer will never ask you to pay to apply. Report suspicious listings using the \"Report\" button.",
      "To the extent permitted by applicable law, BaliKerja's total liability for any claim is limited to the publication fees actually paid by the Employer in the last 12 months.",
      "The Platform is provided \"as is\". BaliKerja does not guarantee uninterrupted service and may change, suspend, or discontinue features with or without notice.",
    ],
  },
  {
    title: "9. Suspension & Termination",
    body: [
      "BaliKerja may restrict, suspend, or terminate access for users who violate these terms, commit fraud, or endanger other users, without compensation.",
    ],
  },
  {
    title: "10. Changes to These Terms",
    body: [
      "BaliKerja may update these terms from time to time. The latest version is always available on this page, and continued use of the Platform constitutes acceptance of the latest version.",
    ],
  },
  {
    title: "11. Governing Law & Contact",
    body: [
      "These terms are governed by and construed under the laws of the Republic of Indonesia. Disputes are resolved amicably first; otherwise they fall under the jurisdiction of Indonesian courts.",
      "Questions about these terms can be sent via the Contact page or the official contact details listed on the site.",
    ],
  },
];

export const PRIVACY_ID: Section[] = [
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

export const PRIVACY_EN: Section[] = [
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

export const FAQ_ID: Section[] = [
  {
    title: "Apakah BaliKerja gratis?",
    body: [
      "Ya, 100% gratis untuk pencari kerja — tanpa registrasi, tanpa akun. Anda langsung melamar ke pemberi kerja via WhatsApp atau email.",
    ],
  },
  {
    title: "Berapa biaya pasang lowongan?",
    body: [
      "Paket tersedia dengan harga murah dan masa tayang 90 hari. Ada juga paket unggulan untuk visibilitas lebih. Lihat semua paket di halaman Pasang Lowongan.",
    ],
  },
  {
    title: "Berapa lama lowongan tayang?",
    body: [
      "Setelah disetujui admin, lowongan tayang sesuai durasi paket (umumnya 90 hari). Setelah masa tayang berakhir, lowongan ditandai \"Ditutup\" dan tetap dapat dilihat di halaman detailnya hingga 90 hari.",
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

export const FAQ_EN: Section[] = [
  {
    title: "Is BaliKerja free?",
    body: [
      "Yes, 100% free for job seekers — no registration, no account. You apply directly to the employer via WhatsApp or email.",
    ],
  },
  {
    title: "How much does it cost to post a job?",
    body: [
      "Packages are available at a cheap price with a 90-day listing window. Featured packages are available for extra visibility. See all packages on the Post a Job page.",
    ],
  },
  {
    title: "How long is a job listed?",
    body: [
      "After admin approval, the listing runs for the package duration (usually 90 days). When the window ends, the listing is marked \"Closed\" and stays viewable on its detail page for 90 days.",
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

export const META: Record<LegalDoc, { id: { title: string; subtitle: string }; en: { title: string; subtitle: string } }> = {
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

const DEFAULT_SECTIONS: Record<LegalDoc, { id: Section[]; en: Section[] }> = {
  terms: { id: TERMS_ID, en: TERMS_EN },
  privacy: { id: PRIVACY_ID, en: PRIVACY_EN },
  faq: { id: FAQ_ID, en: FAQ_EN },
};

const MONTHS_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Deterministic "Month YYYY" formatting (no locale APIs → no hydration drift). */
function formatUpdatedAt(iso: string, lang: "id" | "en"): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const month = (lang === "id" ? MONTHS_ID : MONTHS_EN)[date.getUTCMonth()];
  return `${month} ${date.getUTCFullYear()}`;
}

export default function LegalView({ doc, content }: { doc: LegalDoc; content?: LegalContent | null }) {
  const { lang } = useLang();
  const sections = content
    ? lang === "id"
      ? content.id
      : content.en
    : DEFAULT_SECTIONS[doc][lang === "id" ? "id" : "en"];
  const meta = META[doc][lang === "id" ? "id" : "en"];
  const title = (lang === "id" ? content?.titleId : content?.titleEn) || meta.title;
  const updatedLabel = content?.updatedAt
    ? formatUpdatedAt(content.updatedAt, lang)
    : lang === "id"
      ? "September 2026"
      : "September 2026";

  return (
    <>
      <PageHeader title={title} subtitle={meta.subtitle} />
      <div className="container-page py-10">
        <div className="mx-auto max-w-2xl space-y-8">
          {updatedLabel && (
            <p className="text-xs text-muted-foreground">
              {lang === "id" ? `Terakhir diperbarui: ${updatedLabel}` : `Last updated: ${updatedLabel}`}
            </p>
          )}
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
