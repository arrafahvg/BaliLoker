/**
 * CV templates — ATS-safe, single-column, print-first.
 *
 * Two deliberate engineering choices:
 *  1. **Inline styles, not Tailwind classes.** The printed PDF must be
 *     predictable, so nothing here depends on utility-class purge order,
 *     CSS-variable theming or dark mode. Only the A4 page geometry lives in
 *     `globals.css` (`.cv-sheet`).
 *  2. **One data model, one renderer per template, no absolute positioning and no
 *     tables.** Empty entries and empty sections are skipped, so a
 *     partially-filled CV can never print stray headings or dangling separators.
 *
 * All three templates are single-column with standard section headings, which is
 * what applicant-tracking systems parse reliably.
 */

import type { ReactNode } from "react";
import type { CvData, CvEducation, CvExperience, CvSectionKey, CvTemplateCode } from "./resume";
import { cvPhotoDimensions } from "./resume";
import { cvLabels, cvPeriod } from "./labels";

export interface CvTemplateMeta {
  code: CvTemplateCode;
  /** i18n keys for the picker UI (see lib/i18n/translations.ts). */
  nameKey: string;
  descKey: string;
  /** Swatch used by the template picker. */
  swatch: { header: string; rule: string };
}

export const CV_TEMPLATES: CvTemplateMeta[] = [
  { code: "classic", nameKey: "cv_tpl_classic", descKey: "cv_tpl_classic_desc", swatch: { header: "#0f766e", rule: "#0f766e" } },
  { code: "modern", nameKey: "cv_tpl_modern", descKey: "cv_tpl_modern_desc", swatch: { header: "#0f172a", rule: "#0f766e" } },
  { code: "minimal", nameKey: "cv_tpl_minimal", descKey: "cv_tpl_minimal_desc", swatch: { header: "#334155", rule: "#94a3b8" } },
];

/** Non-empty contact parts, in print order, without dangling separators. */
function contactParts(data: CvData): string[] {
  const b = data.basics;
  return [b.email, b.phone, b.city, b.website].map((v) => v.trim()).filter(Boolean);
}

function hasText(values: string[]): boolean {
  return values.some((v) => v.trim().length > 0);
}

/** True when the section has anything worth printing a heading for. */
export function sectionHasContent(data: CvData, key: CvSectionKey): boolean {
  switch (key) {
    case "summary":
      return data.basics.summary.trim().length > 0;
    case "experience":
      return data.experience.some((e) => e.role || e.company);
    case "education":
      return data.education.some((e) => e.degree || e.school);
    case "skills":
      return data.skills.some((s) => s.name);
    case "languages":
      return data.languages.some((l) => l.name);
    case "certifications":
      return data.certifications.some((c) => c.name);
    default:
      return false;
  }
}

export { contactParts, hasText };

// ---------------------------------------------------------------------------
// Section renderers
// ---------------------------------------------------------------------------

/** The role/company/period line of one experience entry (no bullets). */
function ExperienceHeader({ data, entry }: { data: CvData; entry: CvExperience }) {
  const period = cvPeriod(entry.start, entry.end, entry.current, data.lang);
  return (
    <div
      className="cv-block"
      style={{ marginBottom: "2px", breakInside: "avoid", pageBreakInside: "avoid" }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "baseline" }}>
        <div style={{ fontSize: "11.5pt", fontWeight: 700, color: "#111827" }}>{entry.role}</div>
        {period ? (
          <div style={{ fontSize: "9.5pt", color: "#4b5563", whiteSpace: "nowrap" }}>{period}</div>
        ) : null}
      </div>
      <div style={{ fontSize: "10pt", color: "#374151" }}>
        {[entry.company, entry.location].filter(Boolean).join(", ")}
      </div>
    </div>
  );
}

/** One bullet of a job entry — its own unit so a very long entry can paginate. */
function ExperienceBullet({ text }: { text: string }) {
  return (
    <div
      className="cv-block"
      style={{
        display: "flex",
        gap: "7px",
        paddingLeft: "16px",
        marginBottom: "1px",
        breakInside: "avoid",
        pageBreakInside: "avoid",
      }}
    >
      <span style={{ color: "#111827" }}>{"\u2022"}</span>
      <span style={{ fontSize: "10pt", lineHeight: 1.45, color: "#1f2937", flex: "1 1 auto" }}>{text}</span>
    </div>
  );
}



/** One education entry — an indivisible block when a CV is paginated. */
function EducationEntry({ data, entry }: { data: CvData; entry: CvEducation }) {
  const period = cvPeriod(entry.start, entry.end, false, data.lang);
  return (
    <div
      className="cv-block"
      style={{ marginBottom: "10px", breakInside: "avoid", pageBreakInside: "avoid" }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "baseline" }}>
        <div style={{ fontSize: "11pt", fontWeight: 700, color: "#111827" }}>{entry.degree}</div>
        {period ? (
          <div style={{ fontSize: "9.5pt", color: "#4b5563", whiteSpace: "nowrap" }}>{period}</div>
        ) : null}
      </div>
      <div style={{ fontSize: "10pt", color: "#374151" }}>
        {[entry.school, entry.location].filter(Boolean).join(", ")}
      </div>
      {entry.notes ? (
        <div style={{ fontSize: "9.5pt", color: "#4b5563", marginTop: "2px" }}>{entry.notes}</div>
      ) : null}
    </div>
  );
}



function SkillLines({ data }: { data: CvData }) {
  const rows = data.skills.filter((s) => s.name);
  if (!rows.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 12px" }}>
      {rows.map((s) => (
        <span key={s.id} style={{ fontSize: "10pt", color: "#1f2937" }}>
          {s.name}
          {s.level > 0 ? <span style={{ color: "#6b7280" }}>{" " + "\u25cf".repeat(s.level)}</span> : null}
        </span>
      ))}
    </div>
  );
}

function LanguageLines({ data }: { data: CvData }) {
  const labels = cvLabels(data.lang);
  const rows = data.languages.filter((l) => l.name);
  if (!rows.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px" }}>
      {rows.map((l) => (
        <span key={l.id} style={{ fontSize: "10pt", color: "#1f2937" }}>
          {l.name}
          <span style={{ color: "#6b7280" }}>{" \u2014 " + labels.levels[l.level]}</span>
        </span>
      ))}
    </div>
  );
}

function CertificationLines({ data }: { data: CvData }) {
  const rows = data.certifications.filter((c) => c.name);
  if (!rows.length) return null;
  return (
    <ul style={{ margin: 0, paddingLeft: "16px", listStyle: "disc" }}>
      {rows.map((c) => (
        <li key={c.id} style={{ fontSize: "10pt", lineHeight: 1.45, color: "#1f2937", marginBottom: "2px" }}>
          {c.name}
          {c.issuer || c.year ? (
            <span style={{ color: "#4b5563" }}>{" \u2014 " + [c.issuer, c.year].filter(Boolean).join(", ")}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}



// ---------------------------------------------------------------------------
// Per-template visual variants (header + section heading styling only — the
// content blocks above are shared, so all three templates stay in sync).
// ---------------------------------------------------------------------------

export function CvSectionHeading({
  label,
  accent,
  variant,
}: {
  label: string;
  accent: string;
  variant: CvTemplateCode;
}) {
  if (variant === "modern") {
    return (
      <div
        className="cv-section-title"
        style={{
          fontSize: "11pt",
          fontWeight: 700,
          color: "#111827",
          borderLeft: `4px solid ${accent}`,
          paddingLeft: "8px",
          marginBottom: "7px",
        }}
      >
        {label}
      </div>
    );
  }
  if (variant === "minimal") {
    return (
      <div
        className="cv-section-title"
        style={{
          fontSize: "10pt",
          fontWeight: 700,
          color: "#334155",
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          borderBottom: "1px solid #cbd5e1",
          paddingBottom: "3px",
          marginBottom: "7px",
        }}
      >
        {label}
      </div>
    );
  }
  return (
    <div
      className="cv-section-title"
      style={{
        fontSize: "11pt",
        fontWeight: 700,
        color: "#111827",
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        borderBottom: `1.5px solid ${accent}`,
        paddingBottom: "3px",
        marginBottom: "7px",
      }}
    >
      {label}
    </div>
  );
}

function CvHeader({ data, variant }: { data: CvData; variant: CvTemplateCode }) {
  const b = data.basics;
  const parts = contactParts(data);
  const name = b.fullName.trim();
  const photo = b.photo?.url ? cvPhotoDimensions(b.photo) : null;
  const photoUrl = b.photo?.url ?? "";
  // With a photo in the top-right corner the text block is left-aligned so the
  // two never collide, regardless of the template's default alignment.
  const centered = variant === "classic" && !photo;
  const nameSize = variant === "classic" ? "24pt" : variant === "modern" ? "26pt" : "21pt";

  return (
    <div
      className="cv-block"
      style={{
        borderBottom: variant === "modern" ? `3px solid ${data.accent}` : "none",
        paddingBottom: variant === "modern" ? "10px" : "0",
        marginBottom: "14px",
        breakInside: "avoid",
        pageBreakInside: "avoid",
      }}
    >
      <div
        style={{
          display: "flex",
          gap: "8mm",
          alignItems: "flex-start",
          justifyContent: "space-between",
        }}
      >
        <div style={{ flex: "1 1 auto", minWidth: 0, textAlign: centered ? "center" : "left" }}>
          <div
            style={{
              fontSize: nameSize,
              fontWeight: 800,
              color: variant === "minimal" ? "#0f172a" : "#111827",
              letterSpacing: variant === "minimal" ? "0.01em" : "-0.01em",
              lineHeight: 1.15,
              wordBreak: "break-word",
            }}
          >
            {name || " "}
          </div>
          {b.headline ? (
            <div
              style={{
                fontSize: "11.5pt",
                fontWeight: variant === "classic" ? 600 : 500,
                color: variant === "classic" ? data.accent : "#475569",
                marginTop: "3px",
              }}
            >
              {b.headline}
            </div>
          ) : null}
          {parts.length ? (
            <div
              style={{
                fontSize: "9.5pt",
                color: "#4b5563",
                marginTop: "7px",
                display: "flex",
                flexWrap: "wrap",
                gap: "4px 10px",
                justifyContent: centered ? "center" : "flex-start",
                wordBreak: "break-word",
              }}
            >
              {parts.map((p, i) => (
                <span key={i}>
                  {p}
                  {i < parts.length - 1 ? <span style={{ color: "#cbd5e1" }}>{"  |  "}</span> : null}
                </span>
              ))}
            </div>
          ) : null}
        </div>
        {photo ? (
          // A plain <img> is required here: the URL is a runtime value stored in
          // the CV, and next/image cannot optimise an arbitrary user object.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl}
            alt=""
            style={{
              width: `${photo.widthMm}mm`,
              height: `${photo.heightMm}mm`,
              objectFit: "cover",
              border: "1px solid #e5e7eb",
              borderRadius: "2px",
              flex: "0 0 auto",
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Pagination model
 *
 * The document is flattened into an ordered list of indivisible items (header,
 * section headings, and one item per job/education entry). The SAME list feeds
 * the screen preview, the page splitter and the printed PDF, so a CV cannot look
 * different in one of them.
 * ------------------------------------------------------------------------- */

export interface CvFlowItem {
  key: string;
  kind: "header" | "heading" | "unit";
  node: ReactNode;
}

function sectionUnits(data: CvData, section: CvSectionKey): CvFlowItem[] {
  switch (section) {
    case "summary":
      return [
        {
          key: "u-summary",
          kind: "unit",
          node: (
            <div
              style={{
                fontSize: "10pt",
                lineHeight: 1.5,
                color: "#1f2937",
                whiteSpace: "pre-wrap",
                marginBottom: "10px",
              }}
            >
              {data.basics.summary}
            </div>
          ),
        },
      ];
    case "experience": {
      const nodes: CvFlowItem[] = [];
      const seen = new Set<string>();
      for (const e of data.experience) {
        if (!e.role && !e.company) continue;
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        nodes.push({
          key: `x-h-${e.id}`,
          kind: "unit",
          node: <ExperienceHeader data={data} entry={e} />,
        });
        for (const [index, bullet] of e.bullets.entries()) {
          if (!bullet.trim()) continue;
          nodes.push({
            key: `x-b-${e.id}-${index}`,
            kind: "unit",
            node: <ExperienceBullet text={bullet} />,
          });
        }
      }
      return nodes;
    }
    case "education":
      return data.education
        .filter((e) => e.degree || e.school)
        .map((e) => ({
          key: `u-edu-${e.id}`,
          kind: "unit" as const,
          node: <EducationEntry data={data} entry={e} />,
        }));
    case "skills":
      return [{ key: "u-skills", kind: "unit", node: <SkillLines data={data} /> }];
    case "languages":
      return [{ key: "u-langs", kind: "unit", node: <LanguageLines data={data} /> }];
    case "certifications":
      return [{ key: "u-certs", kind: "unit", node: <CertificationLines data={data} /> }];
    default:
      return [];
  }
}

export function cvFlowItems(data: CvData): CvFlowItem[] {
  const labels = cvLabels(data.lang);
  const items: CvFlowItem[] = [
    { key: "header", kind: "header", node: <CvHeader data={data} variant={data.template} /> },
  ];
  for (const section of data.sectionOrder) {
    if (!sectionHasContent(data, section)) continue;
    items.push({
      key: `h-${section}`,
      kind: "heading",
      node: <CvSectionHeading label={labels.sections[section]} accent={data.accent} variant={data.template} />,
    });
    items.push(...sectionUnits(data, section));
  }
  return items;
}

/**
 * Renders flow items. The gap between sections is `paddingTop` on headings —
 * padding rather than margin, so an item's measured height is exactly what the
 * page splitter accounts for.
 */
export function CvFlow({ items }: { items: CvFlowItem[] }) {
  return (
    <>
      {items.map((item) => (
        <div
          key={item.key}
          data-cv-item
          className="cv-flow-item"
          style={item.kind === "heading" ? { paddingTop: "12px" } : undefined}
        >
          {item.node}
        </div>
      ))}
    </>
  );
}

/**
 * Single-sheet renderer (used for the landing-page thumbnails). The editor
 * preview and the PDF use `CvPaginatedSheet`, which splits the same flow items
 * across real A4 pages.
 */
export function CvSheet({ data, className }: { data: CvData; className?: string }) {
  const items = cvFlowItems(data);
  return (
    <div className={className ? `cv-sheet ${className}` : "cv-sheet"} data-template={data.template}>
      {items.length <= 1 ? (
        <div style={{ fontSize: "10pt", color: "#9ca3af", textAlign: "center", marginTop: "24px" }}>
          {"\u2014"}
        </div>
      ) : (
        <CvFlow items={items} />
      )}
    </div>
  );
}