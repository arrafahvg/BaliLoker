import type { Metadata } from "next";
import ContactView from "@/components/contact/contact-view";
import { getPublicSettings } from "@/lib/repositories/public-content";

export const metadata: Metadata = {
  title: "Kontak — BaliKerja",
  description: "Hubungi tim BaliKerja.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  // §54/§81: contact details are admin-managed (cms_settings via /admin/settings),
  // same source the footer renders from.
  const settings = await getPublicSettings();
  return <ContactView settings={settings} />;
}