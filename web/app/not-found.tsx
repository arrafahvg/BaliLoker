import Link from "next/link";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { Lang } from "@/types";
import NotFoundView from "@/components/layout/not-found-view";

export const metadata: Metadata = {
  title: "Halaman tidak ditemukan — BaliKerja",
  robots: { index: false },
};

export default async function NotFound() {
  const lang = ((await cookies()).get("balikerja_lang")?.value === "en" ? "en" : "id") as Lang;
  return <NotFoundView lang={lang} />;
}