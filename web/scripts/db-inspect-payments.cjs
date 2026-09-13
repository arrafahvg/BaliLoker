/* eslint-disable @typescript-eslint/no-require-imports */
// One-off: inspect the latest submissions + their payments (safe to delete).
const fs = require("fs");
for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}
const { createClient } = require("@supabase/supabase-js");
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

(async () => {
  const s = await svc.from("job_submissions")
    .select("id, created_at, contact_name, contact_email, jobs!job_submissions_job_id_fkey(title, status, management_token)")
    .order("created_at", { ascending: false })
    .limit(5);
  const fullToken = process.argv.includes("--token")
    ? (Array.isArray(s.data?.[0]?.jobs) ? s.data[0].jobs[0]?.management_token : s.data?.[0]?.jobs?.management_token) ?? ""
    : "";
  console.log("FULL_TOKEN:", fullToken);
  console.log("=== job_submissions (latest 5) ===");
  for (const r of s.data ?? []) {
    const j = Array.isArray(r.jobs) ? r.jobs[0] : r.jobs;
    console.log(JSON.stringify({
      id: r.id, created: r.created_at, contact: r.contact_email,
      title: j?.title, status: j?.status,
      token: j?.management_token ? j.management_token.slice(0, 8) + "..." : null,
    }));
  }
  if (s.error) console.log("submissions ERR:", s.error.message);

  const p = await svc.from("payments")
    .select("external_id, submission_id, provider, amount_idr, status, provider_ref, created_at")
    .order("created_at", { ascending: false })
    .limit(5);
  console.log("=== payments (latest 5) ===");
  for (const r of p.data ?? []) console.log(JSON.stringify(r));
  if (p.error) console.log("payments ERR:", p.error.message);

  const w = await svc.from("payment_webhooks")
    .select("id, external_id, sig_valid, created_at")
    .order("created_at", { ascending: false })
    .limit(5);
  console.log("=== payment_webhooks (latest 5) ===");
  for (const r of w.data ?? []) console.log(JSON.stringify(r));
  if (w.error) console.log("webhooks ERR:", w.error.message);
})();
