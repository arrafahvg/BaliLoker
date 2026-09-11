// One-off generator: emits the legal pages seed SQL from the built-in
// constants in web/components/legal/legal-view.tsx so the DB seed can never
// drift from the platform default content.
import fs from "node:fs";

const SRC = "c:/Users/user/Documents/BaliLoker/web/components/legal/legal-view.tsx";
const OUT = process.argv[2];
if (!OUT) {
  console.error("usage: node gen-legal-seed.mjs <output.sql>");
  process.exit(1);
}

const src = fs.readFileSync(SRC, "utf8");

function grabArray(name) {
  const re = new RegExp(`export const ${name}: Section\\[\\] = (\\[[\\s\\S]*?\\n\\]);`);
  const m = src.match(re);
  if (!m) throw new Error(`constant not found: ${name}`);
  return eval(m[1]); // plain array literal — safe: repo-controlled source
}

function grabMeta() {
  const re = /export const META: Record<[^>]*> = (\{[\s\S]*?\n\});/;
  const m = src.match(re);
  if (!m) throw new Error("META not found");
  return eval("(" + m[1] + ")");
}

const arrays = {
  terms: { id: grabArray("TERMS_ID"), en: grabArray("TERMS_EN") },
  privacy: { id: grabArray("PRIVACY_ID"), en: grabArray("PRIVACY_EN") },
  faq: { id: grabArray("FAQ_ID"), en: grabArray("FAQ_EN") },
};
const META = grabMeta();

const esc = (s) => s.replace(/'/g, "''");

const rows = ["terms", "privacy", "faq"].map((slug) => {
  const bodyId = JSON.stringify(arrays[slug].id);
  const bodyEn = JSON.stringify(arrays[slug].en);
  return `  ('${slug}', '${esc(META[slug].id.title)}', '${esc(META[slug].en.title)}',\n   '${esc(bodyId)}',\n   '${esc(bodyEn)}',\n   true)`;
});

const sql = `-- ---------------------------------------------------------------------------
-- §015: Seed the three legal pages (terms / privacy / faq) with the platform
-- default content, generated from web/components/legal/legal-view.tsx via
-- scripts/gen-legal-seed.mjs (single source of truth).
-- Idempotent: existing rows (admin-edited content) are never overwritten.
-- ---------------------------------------------------------------------------
insert into public.cms_pages (slug, title_id, title_en, body_id, body_en, is_published)
values
${rows.join(",\n")}
on conflict (slug) do nothing;
`;

fs.writeFileSync(OUT, sql, "utf8");
console.log(`wrote ${OUT} (${sql.length} bytes)`);
