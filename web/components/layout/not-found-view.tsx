import Link from "next/link";
import { useLang } from "@/lib/i18n/context";
import type { Lang } from "@/types";

export default function NotFoundView({ lang }: { lang: Lang }) {
  const id = lang === "id";
  return (
    <div className="container-page flex flex-col items-center justify-center py-24 text-center">
      <p className="font-heading text-6xl font-extrabold text-primary">404</p>
      <h1 className="mt-3 font-heading text-2xl font-bold text-foreground">
        {id ? "Halaman tidak ditemukan" : "Page not found"}
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        {id ? "Halaman yang Anda cari tidak ada atau telah dipindahkan." : "The page you're looking for doesn't exist or has been moved."}
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
      >
        {id ? "Kembali ke Beranda" : "Back to Home"}
      </Link>
    </div>
  );
}