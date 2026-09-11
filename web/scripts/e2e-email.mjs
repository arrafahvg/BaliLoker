// One-off E2E test of the email notification pipeline (§37). Safe to delete.
//
// Modes:
//   node scripts/e2e-email.mjs --to you@example.com          → full app E2E:
//       POST /api/post-job then verify NO manage-link email is sent before
//       payment (it now fires only from the PAYMENT_PAID webhook — see
//       regression note below).
//   node scripts/e2e-email.mjs --to you@example.com --direct → send a plain
//       test email straight through the Resend REST API (isolates provider
//       config — API key scope / verified domain — from the app integration).
//
// Regression: the job management-link email is intentionally NOT sent at
// submission anymore (a paying employer only gets it after payment settles,
// via the PAYMENT_PAID webhook). So after a fresh submission the expected
// result for job_manage_link is "none", not SENT.
//
// Requires the Next dev server running (npm run dev) for the full mode.
import fs from "node:fs";

// Load .env.local (same pattern as db-check.cjs).
for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}

const args = process.argv.slice(2);
const toIdx = args.indexOf("--to");
const TO = toIdx !== -1 ? args[toIdx + 1] : "";
const DIRECT = args.includes("--direct");
const BASE = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

if (!TO || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(TO)) {
  console.error("usage: node scripts/e2e-email.mjs --to <email> [--direct]");
  process.exit(1);
}

console.log(`E2E email → ${TO}  (BASE=${BASE}, mode=${DIRECT ? "direct" : "full app"})`);

// ---------------------------------------------------------------------------
if (DIRECT) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [TO],
      subject: "BaliKerja E2E — direct Resend test",
      text: "Direct Resend REST smoke test from e2e-email.mjs.",
    }),
  });
  const body = await res.text();
  console.log("RESEND DIRECT:", res.status, body.slice(0, 400));
  process.exit(res.ok ? 0 : 1);
}

// --- Full app E2E -----------------------------------------------------------
const post = await fetch(`${BASE}/api/post-job`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    title: "E2E Email Barista",
    company: "E2E Email Test Cafe",
    companyDescription: "Kafe uji coba email.",
    description: "Lowongan uji coba pipeline email notifikasi tautan kelola lowongan.",
    responsibilities: ["Membuat kopi"],
    requirements: ["Ramah"],
    benefits: [],
    skills: ["Barista"],
    languages: [],
    salaryMin: 3000000,
    salaryMax: 4000000,
    salaryVisible: true,
    experience: "Entry Level",
    education: "SMA/SMK",
    positions: 1,
    deadline: null,
    workMode: "onsite",
    categorySlug: "restaurant-fnb",
    type: "Full-time",
    regency: "badung",
    area: "Canggu",
    applyWhatsapp: "628123456001",
    applyEmail: "",
    applyUrl: "",
    packageCode: "BASIC",
    contactName: "E2E Tester",
    contactEmail: TO,
    contactPhone: "628123456001",
    agreeTerms: true,
  }),
});
const created = await post.json();
console.log("POST /api/post-job:", post.status, JSON.stringify(created).slice(0, 300));
if (!created.ok) {
  console.error("E2E FAILED at job creation — see status above.");
  process.exit(1);
}
const managementToken = created.managementToken;

// Give any (should be none) inline send a beat, then check the notifications row
// scoped to THIS job's management token. Expected (regression): no SENT email,
// because the manage-link email now only fires after payment (PAYMENT_PAID).
await new Promise((r) => setTimeout(r, 3000));

const { createClient } = await import("@supabase/supabase-js");
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const { data: rows, error } = await svc
  .from("notifications")
  .select("id, channel, recipient, template_key, status, error, payload, sent_at, created_at")
  .eq("template_key", "job_manage_link")
  .eq("payload->>management_token", managementToken)
  .eq("recipient", TO)
  .order("created_at", { ascending: false })
  .limit(5);

if (error) {
  console.error("notifications query failed:", error.message);
  process.exit(1);
}

const row = rows?.[0];
console.log("PRE-PAYMENT NOTIFICATION ROW(S):", rows?.length ?? 0);
if (row) {
  console.log("  id          :", row.id);
  console.log("  template    :", row.template_key);
  console.log("  status      :", row.status);
  console.log("  error       :", row.error ?? "—");
  console.log("  sent_at     :", row.sent_at ?? "—");
  console.log("  manage_url  :", row.payload?.manage_url ?? "—");
}

// Regression assertion: before payment there must be NO SENT manage-link email.
const sentRows = (rows ?? []).filter((r) => r.status === "SENT");
const ok = sentRows.length === 0;
console.log(ok ? "E2E PASS: no manage-link email sent before payment (regression confirmed)." : `E2E FAILED: found ${sentRows.length} SENT manage-link email(s) before payment.`);
process.exit(ok ? 0 : 1);