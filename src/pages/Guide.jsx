import React from "react";
import { Link } from "react-router-dom";
import { UserSearch, Building2, UserCheck, Search, Send, Wallet, ClipboardList, Eye, MessageCircle, Clock, FileText } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";

export default function Guide() {
  const { t, lang } = useLang();

  const seekerSteps = [
    { icon: Search, title: lang === "id" ? "Cari lowongan" : "Find a job", desc: lang === "id" ? "Gunakan pencarian atau filter kategori & lokasi untuk menemukan lowongan yang cocok." : "Use search or filter by category & location to find a suitable vacancy." },
    { icon: UserCheck, title: lang === "id" ? "Buka detail lowongan" : "Open the job detail", desc: lang === "id" ? "Baca persyaratan, benefit, dan informasi perusahaan dengan teliti." : "Read the requirements, benefits, and company information carefully." },
    { icon: MessageCircle, title: lang === "id" ? "Lamar lewat metode yang tersedia" : "Apply via the available methods", desc: lang === "id" ? "Kirim lamaran melalui WhatsApp, email, atau tautan yang disediakan pemberi kerja." : "Send your application via WhatsApp, email, or the link provided by the employer." },
    { icon: Clock, title: lang === "id" ? "Pantau status" : "Follow up", desc: lang === "id" ? "Tunggu kabar dari pemberi kerja. Pastikan kontak Anda aktif dan mudah dihubungi." : "Wait for a response from the employer. Make sure your contact is active and reachable." },
  ];

  const employerSteps = [
    { icon: ClipboardList, title: lang === "id" ? "Siapkan informasi lowongan" : "Prepare the job details", desc: lang === "id" ? "Siapkan judul, deskripsi, persyaratan, gaji, dan lokasi kerja." : "Prepare the title, description, requirements, salary, and work location." },
    { icon: Send, title: lang === "id" ? "Isi formulir pasang lowongan" : "Fill in the posting form", desc: lang === "id" ? "Buka halaman Pasang Lowongan dan lengkapi 4 langkah: lowongan, perusahaan, paket, pratinjau." : "Open the Post a Job page and complete 4 steps: job info, company, package, preview." },
    { icon: Wallet, title: lang === "id" ? "Pilih paket & bayar" : "Choose a package & pay", desc: lang === "id" ? "Pilih paket mulai dari Rp5.000 dan selesaikan pembayaran sesuai instruksi." : "Pick a package from Rp5,000 and complete the payment as instructed." },
    { icon: Eye, title: lang === "id" ? "Tinjauan admin & tayang" : "Admin review & publication", desc: lang === "id" ? "Tim kami memeriksa lowongan Anda, lalu tayang biasanya dalam hitungan jam. Pantau statusnya lewat tautan kelola lowongan." : "Our team reviews your vacancy, then it goes live — usually within hours. Track its status via the manage-job link." },
  ];

  return (
    <>
      <PageHeader title={t("nav_guide")} subtitle={t("guide_sub")} />
      <div className="container-page py-10">
        <div className="mx-auto max-w-3xl space-y-12">
          {/* For job seekers */}
          <section>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <UserSearch className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-heading text-xl font-bold text-foreground">{t("guide_seekers_title")}</h2>
                <p className="text-sm text-muted-foreground">{t("guide_seekers_sub")}</p>
              </div>
            </div>
            <ol className="mt-5 space-y-3">
              {seekerSteps.map((step, i) => (
                <li key={i} className="flex gap-4 rounded-2xl border border-border bg-card p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-semibold text-foreground">{step.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{step.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Button asChild className="mt-5 rounded-full">
              <Link to="/jobs">{t("guide_seekers_cta")}</Link>
            </Button>
          </section>

          {/* For employers */}
          <section>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/10 text-accent">
                <Building2 className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-heading text-xl font-bold text-foreground">{t("guide_employers_title")}</h2>
                <p className="text-sm text-muted-foreground">{t("guide_employers_sub")}</p>
              </div>
            </div>
            <ol className="mt-5 space-y-3">
              {employerSteps.map((step, i) => (
                <li key={i} className="flex gap-4 rounded-2xl border border-border bg-card p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-semibold text-foreground">{step.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{step.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Button asChild className="mt-5 rounded-full bg-accent text-accent-foreground hover:bg-accent/90">
              <Link to="/post-job">{t("guide_employers_cta")}</Link>
            </Button>
          </section>

          {/* Note */}
          <div className="rounded-2xl bg-secondary/60 p-5">
            <div className="flex items-start gap-3">
              <FileText className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <p className="text-sm text-muted-foreground">
                {lang === "id"
                  ? "Semua lowongan diperiksa admin sebelum ditayangkan untuk menjaga kualitas dan keamanan pencari kerja. Ada pertanyaan? Hubungi kami lewat halaman Kontak."
                  : "Every vacancy is reviewed by our admin before publication to keep the platform safe for job seekers. Questions? Reach us via the Contact page."}
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}