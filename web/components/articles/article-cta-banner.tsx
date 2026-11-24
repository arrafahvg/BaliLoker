import Link from "next/link";
import { Briefcase, FileText, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ArticleCtaBanner() {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-primary/10 via-primary/5 to-secondary/40 p-6 sm:p-8 shadow-sm">
      <div className="max-w-2xl space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-primary">
          Karir di Bali
        </span>
        <h3 className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          Siap Mendapatkan Pekerjaan Impian di Bali?
        </h3>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Temukan ratusan lowongan kerja terverifikasi di seluruh Bali atau buat CV profesional standar HRD secara gratis dan instan.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button asChild className="gap-2 shadow-sm font-semibold">
            <Link href="/jobs">
              <Briefcase className="h-4 w-4" />
              Cari Lowongan Kerja
            </Link>
          </Button>

          <Button asChild variant="outline" className="gap-2 font-semibold bg-background/80 hover:bg-background">
            <Link href="/cv">
              <FileText className="h-4 w-4 text-primary" />
              Buat CV Gratis
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
