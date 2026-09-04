"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Settings, Plus, Trash2, Check, AlertCircle, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/layout/page-header";
import {
  updateCmsSettingAction,
  deleteCmsSettingAction,
  type CmsSettingResult,
} from "../../actions";

interface SettingRow {
  key: string;
  value: unknown;
  updatedAt: string;
  updatedBy: string;
}

function prettyValue(value: unknown): string {
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2);
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export default function CmsSettingsForm({ settings }: { settings: SettingRow[] }) {
  const router = useRouter();
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const runAction = async (action: () => Promise<CmsSettingResult>) => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await action();
      if (result.error) setNotice({ type: "error", message: result.error });
      else if (result.success) {
        setNotice({ type: "success", message: result.success });
        setEditingKey(null);
        startTransition(() => router.refresh());
      }
    } catch (err) {
      setNotice({ type: "error", message: err instanceof Error ? err.message : "Action failed." });
    } finally {
      setBusy(false);
    }
  };

  const handleSave = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    runAction(() => updateCmsSettingAction({}, new FormData(e.currentTarget)));
  };

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    runAction(() => updateCmsSettingAction({}, new FormData(form)));
    form.reset();
  };

  const handleDelete = (key: string) => {
    if (!confirm(`Delete setting "${key}"? This may affect site content.`)) return;
    const formData = new FormData();
    formData.append("key", key);
    runAction(() => deleteCmsSettingAction({}, formData));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="CMS Settings"
        subtitle="Site content configuration (spec §54) — JSONB key/value pairs consumed by public pages."
      />

      {notice && (
        <div
          role="alert"
          className={`p-3 rounded-xl border flex items-center justify-between text-sm ${
            notice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200"
              : "bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200"
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === "success" ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {notice.message}
          </span>
          <button onClick={() => setNotice(null)} className="text-xs font-semibold underline">Dismiss</button>
        </div>
      )}

      <Card>
        <CardContent className="p-4">
          <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="w-full sm:w-64">
              <label htmlFor="new-key" className="text-xs font-medium text-muted-foreground block mb-1">New setting key</label>
              <Input id="new-key" name="key" required placeholder="e.g. home.hero_tagline" />
            </div>
            <div className="flex-1 w-full">
              <label htmlFor="new-value" className="text-xs font-medium text-muted-foreground block mb-1">Value (text or JSON)</label>
              <Input id="new-value" name="value" placeholder='e.g. {"tagline": "Kerja Bali"} or plain text' />
            </div>
            <Button type="submit" disabled={busy || isPending}>
              <Plus className="h-4 w-4" /> Add Setting
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Settings className="h-4 w-4 text-primary" />
              Settings
            </h2>
            <span className="text-xs text-muted-foreground">{settings.length} keys</span>
          </div>
          {settings.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">
              No settings stored yet. Add your first key above.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {settings.map((s) => (
                <div key={s.key} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-medium text-foreground">{s.key}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Updated {formatDateTime(s.updatedAt)} by {s.updatedBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {editingKey === s.key ? (
                        <Badge variant="secondary">editing</Badge>
                      ) : (
                        <Button variant="ghost" size="sm" onClick={() => setEditingKey(s.key)} disabled={busy || isPending}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                      <Button type="button" variant="ghost" size="sm" onClick={() => handleDelete(s.key)} disabled={busy || isPending} className="text-destructive hover:bg-destructive/10">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {editingKey === s.key ? (
                    <form onSubmit={handleSave} className="mt-3 space-y-2">
                      <input type="hidden" name="key" value={s.key} />
                      <textarea
                        name="value"
                        defaultValue={prettyValue(s.value)}
                        rows={4}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <Button type="button" variant="ghost" size="sm" onClick={() => setEditingKey(null)} disabled={busy || isPending}>
                          <X className="h-3.5 w-3.5" /> Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={busy || isPending}>
                          <Check className="h-3.5 w-3.5" /> Save
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <pre className="mt-2 max-h-24 overflow-auto rounded-lg border border-border bg-secondary/40 p-2 text-[11px] font-mono text-foreground">
                      {prettyValue(s.value)}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
