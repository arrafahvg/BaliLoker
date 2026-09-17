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

import type { CvData, CvSectionKey, CvTemplateCode } from "./resume";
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

function ExperienceEntries({ data }: { data: CvData }) {
  const rows = data.experience.filter((e) => e.role || e.company);
  if (!rows.length) return null;
  return (
    <>
      {rows.map((e) => {
        const period = cvPeriod(e.start, e.end, e.current, data.lang);
        return (
          <div
            key={e.id}
            className="cv-block"
            style={{ marginBottom: "12px", breakInside: "avoid", pageBreakInside: "avoid" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "baseline" }}>
              <div style={{ fontSize: "11.5pt", fontWeight: 700, color: "#111827" }}>{e.role}</div>
              {period ? (
                <div style={{ fontSize: "9.5pt", color: "#4b5563", whiteSpace: "nowrap" }}>{period}</div>
              ) : null}
            </div>
            <div style={{ fontSize: "10pt", color: "#374151" }}>
              {[e.company, e.location].filter(Boolean).join(", ")}
            </div>
            {hasText(e.bullets) ? (
              <ul style={{ margin: "4px 0 0", paddingLeft: "16px", listStyle: "disc" }}>
                {e.bullets
                  .filter((b) => b.trim())
                  .map((b, i) => (
                    <li
                      key={i}
                      style={{ fontSize: "10pt", lineHeight: 1.45, color: "#1f2937", marginBottom: "2px" }}
                    >
                      {b}
                    </li>
                  ))}
              </ul>
            ) : null}
          </div>
        );
      })}
    </>
  );
}

function EducationEntries({ data }: { data: CvData }) {
  const rows = data.education.filter((e) => e.degree || e.school);
  if (!rows.length) return null;
  return (
    <>
      {rows.map((e) => {
        const period = cvPeriod(e.start, e.end, false, data.lang);
        return (
          <div
            key={e.id}
            className="cv-block"
            style={{ marginBottom: "10px", breakInside: "avoid", pageBreakInside: "avoid" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "baseline" }}>
              <div style={{ fontSize: "11pt", fontWeight: 700, color: "#111827" }}>{e.degree}</div>
              {period ? (
                <div style={{ fontSize: "9.5pt", color: "#4b5563", whiteSpace: "nowrap" }}>{period}</div>
              ) : null}
            </div>
            <div style={{ fontSize: "10pt", color: "#374151" }}>
              {[e.school, e.location].filter(Boolean).join(", ")}
            </div>
            {e.notes ? (
              <div style={{ fontSize: "9.5pt", color: "#4b5563", marginTop: "2px" }}>{e.notes}</div>
            ) : null}
          </div>
        );
      })}
    </>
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

function SectionContent({ data, section }: { data: CvData; section: CvSectionKey }) {
  switch (section) {
    case "summary":
      return (
        <div style={{ fontSize: "10pt", lineHeight: 1.5, color: "#1f2937", whiteSpace: "pre-wrap" }}>
          {data.basics.summary}
        </div>
      );
    case "experience":
      return <ExperienceEntries data={data} />;
    case "education":
      return <EducationEntries data={data} />;
    case "skills":
      return <SkillLines data={data} />;
    case "languages":
      return <LanguageLines data={data} />;
    case "certifications":
      return <CertificationLines data={data} />;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Per-template visual variants (header + section heading styling only — the
// content blocks above are shared, so all three templates stay in sync).
// ---------------------------------------------------------------------------

function SectionHeading({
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
  const centered = variant === "classic";
  const nameSize = variant === "classic" ? "24pt" : variant === "modern" ? "26pt" : "21pt";

  return (
    <div
      className="cv-block"
      style={{
        textAlign: centered ? "center" : "left",
        borderBottom: variant === "modern" ? `3px solid ${data.accent}` : "none",
        paddingBottom: variant === "modern" ? "10px" : "0",
        marginBottom: "14px",
        breakInside: "avoid",
        pageBreakInside: "avoid",
      }}
    >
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
  );
}

/** Renders every enabled+non-empty section in the user's chosen order. */
function Sections({ data }: { data: CvData }) {
  const labels = cvLabels(data.lang);
  const visible = data.sectionOrder.filter((key) => sectionHasContent(data, key));
  return (
    <>
      {visible.map((key) => (
        <div
          key={key}
          style={{ marginBottom: key === "experience" ? "16px" : "14px", breakInside: "avoid", pageBreakInside: "avoid" }}
        >
          <SectionHeading label={labels.sections[key]} accent={data.accent} variant={data.template} />
          <SectionContent data={data} section={key} />
        </div>
      ))}
      {!visible.length ? (
        <div style={{ fontSize: "10pt", color: "#9ca3af", textAlign: "center", marginTop: "24px" }}>
          {"\u2014"}
        </div>
      ) : null}
    </>
  );
}

/** The A4 page. Geometry lives in `globals.css` (`.cv-sheet`). */
export function CvSheet({ data, className }: { data: CvData; className?: string }) {
  return (
    <div className={className ? `cv-sheet ${className}` : "cv-sheet"} data-template={data.template}>
      <CvHeader data={data} variant={data.template} />
      <Sections data={data} />
    </div>
  );
}