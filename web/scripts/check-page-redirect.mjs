/* eslint-disable @typescript-eslint/no-require-imports */
// Checks the behaviour of a page number that is past the end of the result
// set: the visitor must land on the last page that has results, and the
// "N jobs" count must be the real number of matches.
//
// Usage: node scripts/check-page-redirect.mjs [baseUrl]
const base = process.argv[2] || "http://localhost:3114";

for (const path of ["/jobs?q=chef", "/jobs?q=chef&page=2", "/jobs?q=chef&page=9", "/jobs?page=99"]) {
  const res = await fetch(base + path, { redirect: "manual" });
  const html = await res.text();
  const links = (html.match(/href="\/jobs\//g) || []).length;
  const count = html.match(/font-semibold text-foreground[^>]*>([0-9]+)/);
  console.log(
    path.padEnd(28),
    "status=" + res.status,
    "location=" + (res.headers.get("location") || "-"),
    "links=" + links,
    "count=" + (count ? count[1] : "?")
  );
}
