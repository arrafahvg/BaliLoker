"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Plus, Edit, Trash2, ExternalLink, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/layout/page-header";
import { createCmsPage, updateCmsPage, deleteCmsPage, type CmsPageData, type CmsPageResult } from "../../actions";
import { LEGAL_SLUGS } from "@/lib/legal-parse";

interface CmsPageRow extends CmsPageData { updated_at: string }
type ModalMode = { type: "create" } | { type: "edit"; page: CmsPageRow } | null;

export default function CmsPagesList({ pages }: { pages: CmsPageRow[] }) {
  const [modal, setModal] = useState<ModalMode>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState<CmsPageResult>({});
  const formRef = useRef<HTMLFormElement>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setIsSubmitting(true);
    const result = modal?.type === "edit"
      ? await updateCmsPage({}, formData)
      : await createCmsPage({}, formData);
    setSubmitState(result);
    setIsSubmitting(false);
    if (!result.error) setModal(null);
  };

  const handleDelete = async (slug: string) => {
    if (!confirm("Delete this page?")) return;
    const formData = new FormData();
    formData.set("slug", slug);
    await deleteCmsPage({}, formData);
  };

  const isLegal = (slug: string) => (LEGAL_SLUGS as readonly string[]).includes(slug);

  return (
    <>
      <PageHeader title="CMS Pages" subtitle="Manage static content pages (About, Terms, Privacy, etc.)">
        <Button onClick={() => setModal({ type: "create" })}><Plus className="h-4 w-4" />New Page</Button>
      </PageHeader>
      <main className="container-page py-8">
        <Card><CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-border">
                <th className="text-left p-4 font-semibold text-sm text-muted-foreground">Slug</th>
                <th className="text-left p-4 font-semibold text-sm text-muted-foreground">Title (ID)</th>
                <th className="text-left p-4 font-semibold text-sm text-muted-foreground">Title (EN)</th>
                <th className="text-center p-4 font-semibold text-sm text-muted-foreground">Status</th>
                <th className="text-left p-4 font-semibold text-sm text-muted-foreground">Updated</th>
                <th className="text-right p-4 font-semibold text-sm text-muted-foreground">Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-border">
                {pages.length === 0 ? (
                  <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No pages yet.</td></tr>
                ) : (
                  pages.map(page => (
                    <tr key={page.slug} className="hover:bg-secondary/50">
                      <td className="p-4 font-mono text-sm">{page.slug}</td>
                      <td className="p-4 text-sm max-w-xs truncate">{page.title_id}</td>
                      <td className="p-4 text-sm max-w-xs truncate text-muted-foreground">{page.title_en || "\u2014"}</td>
                      <td className="p-4 text-center"><Badge variant={page.is_published ? "default" : "secondary"}>{page.is_published ? "Published" : "Draft"}</Badge></td>
                      <td className="p-4 text-sm text-muted-foreground">{new Date(page.updated_at).toLocaleDateString("id-ID")}</td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <a href={`/${page.slug}`} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg hover:bg-secondary text-muted-foreground"><ExternalLink className="h-4 w-4" /></a>
                          {isLegal(page.slug) ? (
                            <Link href="/admin/cms/legal" className="p-2 rounded-lg hover:bg-secondary text-muted-foreground" title="Edit on the Legal Pages editor"><Edit className="h-4 w-4" /></Link>
                          ) : (
                            <Button variant="ghost" size="sm" onClick={() => setModal({ type: "edit", page })}><Edit className="h-4 w-4" /></Button>
                          )}
                          {!isLegal(page.slug) && (
                            <Button type="button" variant="ghost" size="sm" onClick={() => handleDelete(page.slug)} className="text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent></Card>
      </main>
      {modal && (
        <ModalContent
          modal={modal}
          setModal={setModal}
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          submitState={submitState}
          formRef={formRef}
        />
      )}
    </>
  );
}
function ModalContent({ modal, setModal, onSubmit, isSubmitting, submitState, formRef }: {
  modal: NonNullable<ModalMode>;
  setModal: (m: ModalMode) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  isSubmitting: boolean;
  submitState: CmsPageResult;
  formRef: React.RefObject<HTMLFormElement | null>;
}) {
  const isEdit = modal.type === "edit";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setModal(null)}>
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h2 className="font-heading text-lg font-bold">{isEdit ? `Edit Page: ${modal.page.slug}` : "Create New Page"}</h2>
          <button onClick={() => setModal(null)} className="p-1 rounded-lg hover:bg-secondary" type="button"><X className="h-5 w-5" /></button>
        </div>
        <form ref={formRef} onSubmit={onSubmit}>
          {isEdit && <input type="hidden" name="slug" value={modal.page.slug} />}
          <div className="p-5 space-y-4">
            <div className="space-y-2">
              <label htmlFor="slug-input" className="block text-sm font-medium">Slug {isEdit ? "" : "*"}</label>
              {isEdit ? <Input value={modal.page.slug} disabled className="bg-secondary" /> : <Input name="slug" id="slug-input" required placeholder="about, terms, privacy-policy" />}
              {!isEdit && <p className="text-xs text-muted-foreground">Lowercase, numbers, hyphens only. Reserved: terms, privacy, faq (use the Legal Pages editor).</p>}
            </div>
            <div className="space-y-2">
              <label htmlFor="title_id" className="block text-sm font-medium">Title (Indonesian) *</label>
              <Input name="title_id" id="title_id" required placeholder="Tentang Kami" defaultValue={isEdit ? modal.page.title_id : ""} />
            </div>
            <div className="space-y-2">
              <label htmlFor="title_en" className="block text-sm font-medium">Title (English)</label>
              <Input name="title_en" id="title_en" placeholder="About Us" defaultValue={isEdit ? modal.page.title_en : ""} />
            </div>
            <div className="space-y-2">
              <label htmlFor="body_id" className="block text-sm font-medium">Body (Indonesian)</label>
              <textarea name="body_id" id="body_id" className="w-full min-h-[150px] rounded-xl border border-input bg-background px-3 py-2 text-sm" defaultValue={isEdit ? modal.page.body_id : ""} />
            </div>
            <div className="space-y-2">
              <label htmlFor="body_en" className="block text-sm font-medium">Body (English)</label>
              <textarea name="body_en" id="body_en" className="w-full min-h-[150px] rounded-xl border border-input bg-background px-3 py-2 text-sm" defaultValue={isEdit ? modal.page.body_en : ""} />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" name="is_published" id="is-published" defaultChecked={isEdit ? modal.page.is_published : false} className="rounded border-input" />
              <label htmlFor="is-published" className="text-sm">Publish</label>
            </div>
            {submitState.error && <p className="text-sm text-destructive">{submitState.error}</p>}
            {submitState.success && <p className="text-sm text-emerald-700">{submitState.success}</p>}
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setModal(null)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : isEdit ? "Save Changes" : "Create Page"}</Button>
            </div>
          </div>
        </form>
      </Card>
    </div>
  );
}