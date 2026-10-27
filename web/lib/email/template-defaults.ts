/**
 * Bilingual email template defaults + pure rendering helpers (spec §37, §63 —
 * "editable email templates through CMS").
 *
 * Intentionally free of "server-only" / server imports so the admin client
 * editor can import the built-ins for live preview. Sending + DB resolution
 * live in `templates.ts`.
 */

export type TemplateVars = Record<string, string>;

export interface EmailTemplate {
  subjectId: string;
  subjectEn: string;
  bodyId: string;
  bodyEn: string;
}

/** Rendered result — html is sanitized server-side before sending. */
export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/* ---------------------------------------------------------------------------
 * Built-in default: job_manage_link (§37 — the private manage URL is the
 * employer's only credential; emailed so it is not lost when the tab closes).
 * ------------------------------------------------------------------------- */
export const BUILTIN_TEMPLATES: Record<string, EmailTemplate> = {
  cv_export_ready: {
    subjectId: "CV Anda siap diunduh — simpan tautan ini",
    subjectEn: "Your CV is ready to download — keep this link",
    bodyId: `<p>Halo,</p>
<p>Terima kasih! Pembayaran Anda sudah kami terima dan CV Anda di <strong>{{site_name}}</strong> siap diunduh sebagai PDF.</p>
<p><a href="{{cv_url}}">{{cv_url}}</a></p>
<p>Simpan email ini: tautan di atas adalah <strong>satu-satunya</strong> cara membuka dan mengedit CV Anda (tidak ada akun). Buka tautannya kapan saja, lalu klik <strong>Unduh PDF</strong> dan pilih “Simpan sebagai PDF”.</p>
<p>Tautan ini aktif <strong>30 hari</strong> setelah pembayaran (sampai {{access_until}}). Setelah itu tautan berhenti berfungsi — Anda perlu membuat CV baru dan membayar lagi.</p>
<p>Terima kasih,<br />Tim {{site_name}}</p>`,
    bodyEn: `<p>Hello,</p>
<p>Thank you! We have received your payment and your CV on <strong>{{site_name}}</strong> is ready to download as a PDF.</p>
<p><a href="{{cv_url}}">{{cv_url}}</a></p>
<p>Keep this email: the link above is the <strong>only</strong> way to open and edit your CV (there is no account). Open it any time, then click <strong>Download PDF</strong> and choose “Save as PDF”.</p>
<p>This link stays active for <strong>30 days</strong> after payment (until {{access_until}}). After that the link stops working — you will need to create a new CV and pay again.</p>
<p>Thank you,<br />The {{site_name}} Team</p>`,
  },
  job_manage_link: {
    subjectId: "Lowongan \"{{job_title}}\" berhasil dibuat — tautan kelola Anda",
    subjectEn: "Your job \"{{job_title}}\" was created — your management link",
    bodyId: `<p>Halo {{contact_name}},</p>
<p>Lowongan Anda <strong>{{job_title}}</strong> telah dibuat di {{site_name}}. Simpan tautan rahasia di bawah — ini adalah <strong>satu-satunya</strong> cara untuk mengelola lowongan dan melihat data pelamar:</p>
<p><a href="{{manage_url}}">{{manage_url}}</a></p>
<p><strong>Perhatian:</strong> siapa pun yang memiliki tautan ini dapat melihat data pelamar. Jangan bagikan ke siapa pun. Tautan ini juga dikirim ke email ini agar tidak hilang.</p>
<p>Terima kasih,<br />Tim {{site_name}}</p>`,
    bodyEn: `<p>Hello {{contact_name}},</p>
<p>Your job <strong>{{job_title}}</strong> has been created on {{site_name}}. Keep the secret link below — it is the <strong>only</strong> way to manage the listing and view applicant data:</p>
<p><a href="{{manage_url}}">{{manage_url}}</a></p>
<p><strong>Caution:</strong> anyone holding this link can see applicant data. Do not share it with anyone. It was also emailed here so it is not lost.</p>
<p>Thank you,<br />The {{site_name}} Team</p>`,
  },
  job_rejected: {
    subjectId: `Lowongan "{{job_title}}" ditolak — pengembalian dana Anda`,
    subjectEn: `Your job "{{job_title}}" was rejected — refund on its way`,
    bodyId: `<p>Halo {{contact_name}},</p>
<p>Mohon maaf, setelah melalui proses moderasi, lowongan Anda <strong>{{job_title}}</strong> tidak dapat kami setujui.</p>
<p><strong>Alasan penolakan:</strong> {{rejection_reason}}</p>
<p>Dana Anda akan kami kembalikan ke akun Anda <strong>segera</strong> atau paling lambat <strong>2×24 jam</strong> sejak penolakan ini.</p>
<p>Terima kasih,<br />Tim {{site_name}}</p>`,
    bodyEn: `<p>Hello {{contact_name}},</p>
<p>Unfortunately, after moderation your job <strong>{{job_title}}</strong> could not be approved.</p>
<p><strong>Rejection reason:</strong> {{rejection_reason}}</p>
<p>Your payment will be refunded to your account <strong>immediately</strong> or within <strong>2×24 hours</strong> of this notice.</p>
<p>Thank you,<br />The {{site_name}} Team</p>`,
  },
  job_changes_requested: {
    subjectId: `Perubahan diperlukan untuk lowongan "{{job_title}}"`,
    subjectEn: `Changes requested for your job "{{job_title}}"`,
    bodyId: `<p>Halo {{contact_name}},</p>
<p>Sebelum lowongan Anda <strong>{{job_title}}</strong> dapat disetujui, admin meminta beberapa perbaikan.</p>
<p><strong>Catatan admin:</strong> {{requester_note}}</p>
<p>Silakan buka tautan kelola di bawah, perbaiki lowongan sesuai catatan, lalu kirim ulang untuk ditinjau kembali:</p>
<p><a href="{{manage_url}}">{{manage_url}}</a></p>
<p>Terima kasih,<br />Tim {{site_name}}</p>`,
    bodyEn: `<p>Hello {{contact_name}},</p>
<p>Before your job <strong>{{job_title}}</strong> can be approved, the admin has requested a few changes.</p>
<p><strong>Admin note:</strong> {{requester_note}}</p>
<p>Open the management link below, update the listing per the note, then resubmit for a fresh review:</p>
<p><a href="{{manage_url}}">{{manage_url}}</a></p>
<p>Thank you,<br />The {{site_name}} Team</p>`,
  },
  job_moderation_notify: {
    subjectId: `Lowongan baru menunggu moderasi: "{{job_title}}"`,
    subjectEn: `New job awaiting moderation: "{{job_title}}"`,
    bodyId: `<p>Halo Admin,</p>
<p>Ada lowongan baru yang sudah dibayar dan menunggu persetujuan Anda di {{site_name}}:</p>
<ul>
  <li><strong>Judul:</strong> {{job_title}}</li>
  <li><strong>Perusahaan:</strong> {{company_name}}</li>
  <li><strong>Lokasi:</strong> {{job_location}}</li>
</ul>
<p>Buka antrean moderasi untuk meninjau dan menyetujui atau menolak lowongan ini:</p>
<p><a href="{{moderation_url}}">{{moderation_url}}</a></p>
<p>Terima kasih,<br />Tim {{site_name}}</p>`,
    bodyEn: `<p>Hello Admin,</p>
<p>A new paid job is awaiting your moderation on {{site_name}}:</p>
<ul>
  <li><strong>Title:</strong> {{job_title}}</li>
  <li><strong>Company:</strong> {{company_name}}</li>
  <li><strong>Location:</strong> {{job_location}}</li>
</ul>
<p>Open the moderation queue to review and approve or reject this listing:</p>
<p><a href="{{moderation_url}}">{{moderation_url}}</a></p>
<p>Thank you,<br />The {{site_name}} Team</p>`,
  },
};

/** Display metadata per template key (labels + editable placeholders). */
export const TEMPLATE_META: Record<string, { label: string; description: string; placeholders: string[] }> = {
  cv_export_ready: {
    label: "CV download ready",
    description: "Sent to the CV owner once their payment settles, with the private link to download and edit the CV.",
    placeholders: ["{{cv_url}}", "{{site_name}}", "{{access_until}}"],
  },
  job_manage_link: {
    label: "Job management link",
    description: "Emailed to the employer when their job is submitted (and again on payment settlement).",
    placeholders: ["{{job_title}}", "{{manage_url}}", "{{contact_name}}", "{{site_name}}"],
  },
  job_rejected: {
    label: "Job rejected",
    description: "Sent to the employer when their job is rejected during moderation or review, and their payment is being refunded.",
    placeholders: ["{{job_title}}", "{{rejection_reason}}", "{{contact_name}}", "{{site_name}}"],
  },
  job_changes_requested: {
    label: "Job changes requested",
    description: "Sent to the employer when an admin requests changes for a pending job, with the management link to edit and resubmit.",
    placeholders: ["{{job_title}}", "{{requester_note}}", "{{manage_url}}", "{{contact_name}}", "{{site_name}}"],
  },
  job_moderation_notify: {
    label: "Job moderation notification",
    description: "Sent to the admin when a paid job-post payment settles and the job enters the moderation queue (PENDING_REVIEW).",
    placeholders: ["{{job_title}}", "{{company_name}}", "{{job_location}}", "{{moderation_url}}", "{{site_name}}"],
  },
};

/** Sample variables for the "send test email" preview. */
export const SAMPLE_VARS: TemplateVars = {
  job_title: "Barista — Kafe Contoh Canggu",
  manage_url: "https://balikerja.id/manage/job/contoh-token-12345",
  rejection_reason: "Konten melanggar kebijakan platform (spam)",
  requester_note: "Mohon perbaiki deskripsi lowongan dan cantumkan rentang gaji yang wajar.",
  contact_name: "Pemberi Kerja",
  site_name: "BaliKerja",
  cv_url: "https://balikerja.id/cv/contoh-token-12345",
  access_until: "18 Okt 2026",
  company_name: "Kafe Contoh Canggu",
  job_location: "Canggu, Badung",
  moderation_url: "https://balikerja.id/admin/moderation",
};

/** Replace {{placeholders}}; unknown vars become empty strings. */
export function fillVars(input: string, vars: TemplateVars): string {
  return input.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) =>
    key in vars ? vars[key] : match
  );
}

/** Plain-text fallback for email clients (strips all HTML tags). */
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Client-safe preview render (NO sanitization — the admin editor is a trusted
 * surface, and the send path re-renders + sanitizes server-side).
 */
export function renderPreview(template: EmailTemplate, lang: "id" | "en", vars: TemplateVars): RenderedEmail {
  const pick = (primary: string, secondary: string) => (primary.trim() ? primary : secondary);
  const withVars = (s: string) => fillVars(s, vars).replace(/\{\{[^}]*\}\}/g, "");
  const subject = withVars(pick(
    lang === "id" ? template.subjectId : template.subjectEn,
    lang === "id" ? template.subjectEn : template.subjectId
  )).trim();
  const html = withVars(pick(
    lang === "id" ? template.bodyId : template.bodyEn,
    lang === "id" ? template.bodyEn : template.bodyId
  ));
  return { subject, html, text: htmlToText(html) };
}