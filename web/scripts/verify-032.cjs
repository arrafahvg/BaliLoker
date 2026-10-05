const fs = require("fs");
for (const l of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}
const { createClient } = require("@supabase/supabase-js");
const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
(async () => {
  const { data } = await anon.from("cms_pages").select("body_en").eq("slug", "faq").maybeSingle();
  const en = data.body_en || "";
  const FROM = "Packages start from IDR 5,000 with a 30-day listing window.";
  const TO   = "Packages start from IDR 5,000 with a 90-day listing window.";
  console.log("exact 'from' sentence present:", en.includes(FROM));
  console.log("where guard matches         :", en.includes(FROM));
  const after = en.split(FROM).join(TO);
  console.log("would change                :", after !== en);
  console.log("re-running it is a no-op    :", !after.includes(FROM));
  for (const m of after.match(new RegExp(".{0,20}(30|90)[- ]day.{0,55}", "g")) || []) console.log("  >>", m);
  const stray = after.match(new RegExp(".{0,60}30[- ]day.{0,60}", "g")) || [];
  console.log("remaining 30-day mentions   :", stray.length);
})();
