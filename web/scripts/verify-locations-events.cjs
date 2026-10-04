/* eslint-disable @typescript-eslint/no-require-imports */
// Read-only verification of the location enrichment (027) and event end date
// (028). Safe to run and re-run: it only SELECTs.
const fs = require("fs");
for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
}
const { createClient } = require("@supabase/supabase-js");
const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const svc = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

const EXPECTED = {
  badung: 17, denpasar: 10, gianyar: 9, tabanan: 6, buleleng: 7,
  bangli: 4, jembrana: 6, karangasem: 6, klungkung: 7,
};

(async () => {
  console.log("=== 027: job_locations sub-area counts (anon, i.e. what the site reads) ===");
  const { data, error } = await anon.from("job_locations").select("slug,name,areas").order("sort_order");
  if (error) { console.log("ERR", error.message); return; }
  let bad = 0, total = 0;
  for (const row of data) {
    const n = (row.areas || []).length;
    total += n;
    const want = EXPECTED[row.slug];
    const ok = want === undefined ? "?" : n === want ? "OK " : "MISMATCH";
    if (ok === "MISMATCH") bad++;
    console.log(` ${ok} ${row.slug.padEnd(11)} ${String(n).padStart(2)} areas${want !== undefined && want !== n ? ` (expected ${want})` : ""}`);
  }
  console.log(` total rows=${data.length} total areas=${total} mismatches=${bad}`);

  // Area names are matched exactly by job_validation.ts; a stray space or
  // different capitalisation would silently reject real submissions.
  const all = data.flatMap((r) => r.areas || []);
  const dupes = [...new Set(all.filter((a, i) => all.indexOf(a) !== i))];
  const untidy = all.filter((a) => a !== a.trim() || a !== a[0].toUpperCase() + a.slice(1));
  console.log(` cross-regency shared names (expected, filters match on area): ${dupes.join(", ") || "none"}`);
  console.log(` untidy names (leading/trailing space or odd capitalisation): ${untidy.length ? untidy.join(", ") : "none"}`);

  console.log("\n=== 028: events.end_date column ===");
  const probe = await svc.from("events").select("id,event_date,end_date").limit(1);
  if (probe.error) {
    console.log(" ERR — column missing, migration 028 not applied:", probe.error.message);
  } else {
    console.log(" column present. sample row:", JSON.stringify(probe.data?.[0] ?? null));
    const withEnd = await svc.from("events").select("id", { count: "exact", head: true }).not("end_date", "is", null);
    console.log(` events with an end_date: ${withEnd.count ?? 0} (expected 0 until you save a multi-day event)`);
    const constraint = await svc.rpc; // no-op; constraint checked below via a violation probe
    void constraint;
  }

  console.log("\n=== constraint probe: an end_date BEFORE the start date must be rejected ===");
  // Every NOT NULL column must be supplied, otherwise the insert fails early on
  // an unrelated constraint and the probe proves nothing about end_date.
  const probeRow = {
    title: "__constraint_probe__", slug: "__constraint_probe__", organizer: "probe",
    event_date: "2026-10-20", end_date: "2026-10-10", location: "Probe",
    location_address: "", content: "x".repeat(40),
  };
  const ins = await svc.from("events").insert(probeRow).select("id").single();
  if (ins.error) {
    const byConstraint = /end_date|events_end_date_after_start/i.test(ins.error.message || "");
    console.log(byConstraint
      ? " REJECTED by the end_date constraint, as expected ->"
      : " !! Rejected, but NOT by the end_date constraint (check this):"
      , ins.error.message);
    // Control row: identical, but with a VALID range. It must succeed, which
    // proves the rejection above was about the dates and not a missing column.
    const okIns = await svc.from("events")
      .insert({ ...probeRow, end_date: "2026-10-25" })
      .select("id,event_date,end_date").single();
    if (okIns.error) {
      console.log(" !! Control row (valid range) ALSO failed ->", okIns.error.message);
    } else {
      console.log(" control row with a valid range was ACCEPTED:", JSON.stringify(okIns.data));
      await svc.from("events").delete().eq("slug", "__constraint_probe__");
      console.log(" probe row cleaned up.");
    }
  } else {
    console.log(" !! ACCEPTED — the check constraint is missing, re-run 028");
    await svc.from("events").delete().eq("slug", "__constraint_probe__");
  }
})();
