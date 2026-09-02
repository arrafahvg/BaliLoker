import React from "react";
import { Search, Star, Trash2, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { useLang } from "@/i18n/LanguageContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const statusCls = {
  pending: "bg-amber-100 text-amber-600",
  published: "bg-emerald-100 text-emerald-600",
  rejected: "bg-red-100 text-red-600",
};

export default function ListingsTable({ listings, onToggleFeature, onDelete }) {
  const { t } = useLang();
  const [q, setQ] = React.useState("");
  const filtered = listings.filter(
    (j) => j.title.toLowerCase().includes(q.toLowerCase()) || j.company.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("admin_search")} className="pl-10" />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-secondary/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">{t("admin_col_job")}</th>
              <th className="hidden px-4 py-3 font-semibold md:table-cell">{t("admin_col_category")}</th>
              <th className="px-4 py-3 font-semibold">{t("admin_col_status")}</th>
              <th className="px-4 py-3 text-right font-semibold">{t("admin_col_actions")}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((job) => (
              <tr key={job.id} className="border-b border-border last:border-0 hover:bg-secondary/30">
                <td className="px-4 py-3">
                  <p className="font-semibold text-foreground">{job.title}</p>
                  <p className="text-xs text-muted-foreground">{job.company}</p>
                </td>
                <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">{job.category}</td>
                <td className="px-4 py-3">
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", statusCls[job.adminStatus])}>
                    {t(`admin_status_${job.adminStatus}`)}
                  </span>
                  {job.tier !== "normal" && job.adminStatus === "published" && (
                    <span className="ml-1.5 inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-600"><Star className="h-3 w-3" /></span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    {job.adminStatus === "published" && (
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => onToggleFeature(job.id)} title={job.tier === "normal" ? t("admin_feature") : t("admin_unfeature")}>
                        <Star className={cn("h-4 w-4", job.tier !== "normal" && "fill-amber-400 text-amber-500")} />
                      </Button>
                    )}
                    <Button asChild size="icon" variant="ghost" className="h-8 w-8">
                      <Link to={`/jobs/${job.slug}`}><ExternalLink className="h-4 w-4" /></Link>
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => onDelete(job.id)} title={t("admin_delete")}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}