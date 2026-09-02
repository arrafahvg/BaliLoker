import type { Metadata } from "next";
import ContactView from "@/components/contact/contact-view";

export const metadata: Metadata = {
  title: "Kontak — BaliKerja",
  description: "Hubungi tim BaliKerja.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return <ContactView />;
}