"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  HelpCircle,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/layout/page-header";
import { saveLegalContentAction, type CmsPageResult } from "../../actions";
import { LEGAL_SLUGS, serializeLegalSections, type Section } from "@/lib/legal-parse";
import { META, TERMS_ID, TERMS_EN, PRIVACY_ID, PRIVACY_EN, FAQ_ID, FAQ_EN, type LegalDoc } from "@/components/legal/legal-view";
import type { LegalPageRow } from "./page";

const DEFAULTS: Record<LegalDoc, { id: Section[]; en: Section[] }> = {
  terms: { id: TERMS_ID, en: TERMS_EN },
  privacy: { id: PRIVACY_ID, en: PRIVACY_EN },
  faq: { id: FAQ_ID, en: FAQ_EN },
};

const DOC_META: Record<LegalDoc, { label: string; icon: typeof FileText; description: string }> = {
  terms: { label: "Terms & Conditions", icon: FileText, description: "Syarat & Ketentuan penggunaan layanan (/terms)." },
  privacy: { label: "Privacy Policy", icon: Shield, description: "Kebijakan Privasi data pengguna (/privacy)." },
  faq: { label: "FAQ", icon: HelpCircle, description: "Pertanyaan Umum (/faq)." },
};

type Lang = "id" | "en";

interface DocState {
  titleId: string;
  titleEn: string;
  isPublished: boolean;
  sections: Record<Lang, Section[]>;
}

/** Load stored DB sections; fall back to the built-in defaults when invalid/missing. */
function parseOr(raw: string, fallback: Section[]): Section[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const ok = parsed.every(
        (s) => typeof s === "object" && s !== null && typeof (s as Section).title === "string" && Array.isArray((s as Section).body)
      );
      if (ok) return parsed as Section[];
    }
  } catch {
    // fall through to defaults
  }
  return fallback;
}

function loadSections(row: LegalPageRow | undefined, lang: Lang, doc: LegalDoc): Section[] {
  if (!row) return DEFAULTS[doc][lang];
  const raw = lang === "id" ? row.body_id : row.body_en;
  if (!raw) return DEFAULTS[doc][lang];
  return parseOr(raw, DEFAULTS[doc][lang]);
}

export default function LegalContentEditor({ pages }: { pages: LegalPageRow[] }) {
  const [docs, setDocs] = useState<Record<LegalDoc, DocState>>(() => {
    const initial = {} as Record<LegalDoc, DocState>;
    for (const doc of LEGAL_SLUGS) {
      const row = pages.find((p) => p.slug === doc);
      initial[doc] = {
        titleId: row?.title_id?.trim() || META[doc].id.title,
        titleEn: row?.title_en?.trim() || META[doc].en.title,
        isPublished: row?.is_published ?? true,
        sections: { id: loadSections(row, "id", doc), en: loadSections(row, "en", doc) },
      };
    }
    return initial;
  });
  const [activeDoc, setActiveDoc] = useState<LegalDoc>("terms");
  const [activeLang, setActiveLang] = useState<Lang>("id");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState<CmsPageResult>({});

  const current = docs[activeDoc];

  /* ---- immutable state helpers ---- */
  const setSections = (doc: LegalDoc, lang: Lang, next: Section[]) =>
    setDocs((prev) => ({
      ...prev,
      [doc]: { ...prev[doc], sections: { ...prev[doc].sections, [lang]: next } },
    }));

  const updateSection = (sIndex: number, patch: Partial<Section>) => {
    const next = current.sections[activeLang].map((s, i) => (i === sIndex ? { ...s, ...patch } : s));
    setSections(activeDoc, activeLang, next);
  };

  const updateParagraph = (sIndex: number, pIndex: number, value: string) => {
    const section = current.sections[activeLang][sIndex];
    updateSection(sIndex, { body: section.body.map((p, i) => (i === pIndex ? value : p)) });
  };

  const addParagraph = (sIndex: number) => {
    const section = current.sections[activeLang][sIndex];
    updateSection(sIndex, { body: [...section.body, ""] });
  };

  const removeParagraph = (sIndex: number, pIndex: number) => {
    const section = current.sections[activeLang][sIndex];
    updateSection(sIndex, { body: section.body.filter((_, i) => i !== pIndex) });
  };

  const moveParagraph = (sIndex: number, pIndex: number, delta: -1 | 1) => {
    const section = current.sections[activeLang][sIndex];
    const target = pIndex + delta;
    if (target < 0 || target >= section.body.length) return;
    const body = [...section.body];
    [body[pIndex], body[target]] = [body[target], body[pIndex]];
    updateSection(sIndex, { body });
  };

  const addSection = () => {
    setSections(activeDoc, activeLang, [...current.sections[activeLang], { title: "", body: [""] }]);
  };

  const removeSection = (sIndex: number) => {
    setSections(activeDoc, activeLang, current.sections[activeLang].filter((_, i) => i !== sIndex));
  };

  const moveSection = (sIndex: number, delta: -1 | 1) => {
    const sections = [...current.sections[activeLang]];
    const target = sIndex + delta;
    if (target < 0 || target >= sections.length) return;
    [sections[sIndex], sections[target]] = [sections[target], sections[sIndex]];
    setSections(activeDoc, activeLang, sections);
  };

  const resetToDefault = () => {
    if (!confirm("Reset this document's Indonesian AND English sections to the platform default? Unsaved edits will be lost (nothing is saved until you press Save).")) return;
    setDocs((prev) => ({
      ...prev,
      [activeDoc]: {
        ...prev[activeDoc],
        sections: {
          id: DEFAULTS[activeDoc].id.map((s) => ({ ...s, body: [...s.body] })),
          en: DEFAULTS[activeDoc].en.map((s) => ({ ...s, body: [...s.body] })),
        },
        titleId: META[activeDoc].id.title,
        titleEn: META[activeDoc].en.title,
      },
    }));
    setSubmitState({});
  };

  /* ---- save ---- */
  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitState({});
    const state = docs[activeDoc];
    const formData = new FormData();
    formData.set("slug", activeDoc);
    formData.set("title_id", state.titleId);
    formData.set("title_en", state.titleEn);
    formData.set("body_id", serializeLegalSections(state.sections.id));
    formData.set("body_en", serializeLegalSections(state.sections.en));
    if (state.isPublished) formData.set("is_published", "on");

    const result = await saveLegalContentAction({}, formData);
    setSubmitState(result);
    setIsSubmitting(false);
    if (!result.error && result.page) {
      const page = result.page;
      setDocs((prev) => ({
        ...prev,
        [activeDoc]: {
          ...prev[activeDoc],
          titleId: page.title_id,
          titleEn: page.title_en || prev[activeDoc].titleEn,
          isPublished: page.is_published,
          sections: {
            id: parseOr(page.body_id, prev[activeDoc].sections.id),
            en: parseOr(page.body_en, prev[activeDoc].sections.en),
          },
        },
      }));
    }
  };

  return (
    <>
      <PageHeader title="Legal Pages" subtitle="Edit Terms & Conditions, Privacy Policy, and FAQ for both languages">
        <a
          href={`/${activeDoc}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-secondary"
        >
          <ExternalLink className="h-4 w-4" />Preview /{activeDoc}
        </a>
      </PageHeader>

      <main className="container-page py-8 space-y-6">
        {/* Document tabs */}
        <div className="flex flex-wrap gap-2">
          {LEGAL_SLUGS.map((doc) => {
            const meta = DOC_META[doc];
            const Icon = meta.icon;
            const active = doc === activeDoc;
            return (
              <button
                key={doc}
                type="button"
                onClick={() => {
                  setActiveDoc(doc);
                  setSubmitState({});
                }}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                  active ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-secondary text-muted-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                {meta.label}
                <Badge variant={docs[doc].isPublished ? "default" : "secondary"} className="ml-1">
                  {docs[doc].isPublished ? "Live" : "Default"}
                </Badge>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSave}>
          <div className="rounded-2xl border border-border bg-card">
            {/* Header: description + publish toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
              <div>
                <h2 className="font-heading text-lg font-bold">{DOC_META[activeDoc].label}</h2>
                <p className="text-xs text-muted-foreground">{DOC_META[activeDoc].description}</p>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={current.isPublished}
                  onChange={(e) => setDocs((prev) => ({ ...prev, [activeDoc]: { ...prev[activeDoc], isPublished: e.target.checked } }))}
                  className="rounded border-input"
                />
                Publish (unchecking shows the platform default on the public page)
              </label>
            </div>

            <div className="space-y-5 p-5">
              {/* Page titles per language */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="legal-title-id" className="block text-sm font-medium">Page title (Indonesian)</label>
                  <Input
                    id="legal-title-id"
                    value={current.titleId}
                    onChange={(e) => setDocs((prev) => ({ ...prev, [activeDoc]: { ...prev[activeDoc], titleId: e.target.value } }))}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="legal-title-en" className="block text-sm font-medium">Page title (English)</label>
                  <Input
                    id="legal-title-en"
                    value={current.titleEn}
                    onChange={(e) => setDocs((prev) => ({ ...prev, [activeDoc]: { ...prev[activeDoc], titleEn: e.target.value } }))}
                  />
                </div>
              </div>

              {/* Language tabs */}
              <div className="inline-flex rounded-xl border border-border p-1">
                {(["id", "en"] as Lang[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setActiveLang(lang)}
                    className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                      activeLang === lang ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {lang === "id" ? "Bahasa Indonesia" : "English"}
                  </button>
                ))}
              </div>

              {/* Sections */}
              <div className="space-y-4">
                {current.sections[activeLang].map((section, sIndex) => (
                  <div key={`${activeDoc}-${activeLang}-${sIndex}`} className="rounded-xl border border-border bg-background/50 p-4">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-muted-foreground">#{sIndex + 1}</span>
                      <Input
                        value={section.title}
                        onChange={(e) => updateSection(sIndex, { title: e.target.value })}
                        placeholder="Section title"
                        className="font-semibold"
                        required
                      />
                      <Button type="button" variant="ghost" size="sm" onClick={() => moveSection(sIndex, -1)} disabled={sIndex === 0} aria-label="Move section up">
                        <ChevronUp className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => moveSection(sIndex, 1)}
                        disabled={sIndex === current.sections[activeLang].length - 1}
                        aria-label="Move section down"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeSection(sIndex)}
                        disabled={current.sections[activeLang].length <= 1}
                        className="text-destructive hover:bg-destructive/10"
                        aria-label="Remove section"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="mt-3 space-y-2">
                      {section.body.map((paragraph, pIndex) => (
                        <div key={pIndex} className="flex items-start gap-2">
                          <textarea
                            value={paragraph}
                            onChange={(e) => updateParagraph(sIndex, pIndex, e.target.value)}
                            className="w-full min-h-[80px] rounded-xl border border-input bg-background px-3 py-2 text-sm leading-relaxed"
                            placeholder="Paragraph text"
                            required
                          />
                          <div className="flex shrink-0 flex-col gap-1">
                            <Button type="button" variant="ghost" size="sm" onClick={() => moveParagraph(sIndex, pIndex, -1)} disabled={pIndex === 0} aria-label="Move paragraph up">
                              <ChevronUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button type="button" variant="ghost" size="sm" onClick={() => moveParagraph(sIndex, pIndex, 1)} disabled={pIndex === section.body.length - 1} aria-label="Move paragraph down">
                              <ChevronDown className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeParagraph(sIndex, pIndex)}
                            disabled={section.body.length <= 1}
                            className="text-destructive hover:bg-destructive/10"
                            aria-label="Remove paragraph"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                      <Button type="button" variant="outline" size="sm" onClick={() => addParagraph(sIndex)}>
                        <Plus className="h-3.5 w-3.5" />Add paragraph
                      </Button>
                    </div>
                  </div>
                ))}
                <Button type="button" variant="outline" onClick={addSection}>
                  <Plus className="h-4 w-4" />Add section
                </Button>
              </div>

              {/* Footer: reset + save */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <Button type="button" variant="ghost" onClick={resetToDefault}>
                  <RotateCcw className="h-4 w-4" />Reset to platform default
                </Button>
                <div className="flex items-center gap-3">
                  {submitState.error && <p className="text-sm text-destructive">{submitState.error}</p>}
                  {submitState.success && <p className="text-sm text-emerald-700">{submitState.success}</p>}
                  <Button type="submit" disabled={isSubmitting}>
                    <Save className="h-4 w-4" />{isSubmitting ? "Saving..." : `Save ${DOC_META[activeDoc].label}`}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </form>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Saved content is stored per language in the database and shown on the public page immediately. When a page is
          unpublished or has no saved content yet, the public page automatically shows the built-in platform default —
          so it never breaks.
        </p>
      </main>
    </>
  );
}