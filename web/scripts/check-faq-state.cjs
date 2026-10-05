const fs = require("fs");
for (const l of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}
const { createClient } = require("@supabase/supabase-js");
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
(async () => {
  const { data } = await svc.from("cms_pages").select("slug,body_id,body_en").eq("slug", "faq").maybeSingle();
  if (!data) { console.log("no faq row"); return; }
  const id = data.body_id || "", en = data.body_en || "";
  console.log("id still says tayang 30 hari :", id.includes("tayang 30 hari"));
  console.log("id already says tayang 90 hari:", id.includes("tayang 90 hari"));
  console.log("en still says 30-day listing  :", en.includes("30-day listing window"));
  console.log("en already says 90-day listing :", en.includes("90-day listing window"));
})();
