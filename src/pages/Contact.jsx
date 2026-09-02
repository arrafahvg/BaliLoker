import React from "react";
import { Mail, MessageCircle, MapPin } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import PageHeader from "@/components/layout/PageHeader";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export default function Contact() {
  const { t, lang } = useLang();
  return (
    <>
      <PageHeader title={t("nav_contact")} subtitle={lang === "id" ? "Hubungi tim BaliKerja." : "Get in touch with the BaliKerja team."} />
      <div className="container-page py-10">
        <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-2">
          <div className="space-y-4">
            <a href="mailto:halo@balikerja.id" className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/5 text-primary"><Mail className="h-5 w-5" /></span>
              <div>
                <p className="text-sm font-semibold text-foreground">Email</p>
                <p className="text-sm text-muted-foreground">halo@balikerja.id</p>
              </div>
            </a>
            <a href="https://wa.me/6281234567890" className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#25D366]/10 text-[#25D366]"><MessageCircle className="h-5 w-5" /></span>
              <div>
                <p className="text-sm font-semibold text-foreground">WhatsApp</p>
                <p className="text-sm text-muted-foreground">+62 812-3456-7890</p>
              </div>
            </a>
            <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/5 text-primary"><MapPin className="h-5 w-5" /></span>
              <div>
                <p className="text-sm font-semibold text-foreground">{lang === "id" ? "Lokasi" : "Location"}</p>
                <p className="text-sm text-muted-foreground">Denpasar, Bali</p>
              </div>
            </div>
          </div>

          <form className="space-y-4 rounded-2xl border border-border bg-card p-5" onSubmit={(e) => e.preventDefault()}>
            <div>
              <Label className="mb-1.5 block text-sm font-medium">{lang === "id" ? "Nama" : "Name"}</Label>
              <Input placeholder={lang === "id" ? "Nama Anda" : "Your name"} />
            </div>
            <div>
              <Label className="mb-1.5 block text-sm font-medium">Email</Label>
              <Input type="email" placeholder="email@contoh.com" />
            </div>
            <div>
              <Label className="mb-1.5 block text-sm font-medium">{lang === "id" ? "Pesan" : "Message"}</Label>
              <Textarea rows={4} placeholder={lang === "id" ? "Tulis pesan..." : "Write your message..."} />
            </div>
            <Button type="submit" className="w-full rounded-full">{lang === "id" ? "Kirim" : "Send"}</Button>
          </form>
        </div>
      </div>
    </>
  );
}