/* eslint-disable @typescript-eslint/no-require-imports */
// Checks the rendered /jobs pages against a running dev server: the number of
// cards, the "N jobs" count and the HTTP status for the search terms and
// filters the page supports.
//
// Usage: node scripts/check-jobs-pages.mjs [baseUrl]
const base = process.argv[2] || "http://localhost:3112";

const CASES = [
  "/jobs",
  "/jobs?page=2",
  "/jobs?location=badung",
  "/jobs?location=gianyar",
  "/jobs?area=Ubud",
  "/jobs?category=restaurant-fnb",
  "/jobs?type=Full-time",
  "/jobs?work_mode=onsite",
  "/jobs?sort=newest",
  "/jobs?sort=salary_high",
  "/jobs?sort=salary_low",
  "/jobs?featured=1",
  "/jobs?q=chef",
  "/jobs?q=barista",
  "/jobs?q=waitress",
  "/jobs?q=chef,barista",
  "/jobs?q=chef%2C%20barista",
  "/jobs?q=housekeeping",
  "/jobs?q=zzzznotfound",
  "/jobs?q=chef&page=2",
  "/jobs?q=%21%21%21",
  "/jobs?q=x%25%2Cid.not.is.null",
];

let failures = 0;
console.log("path".padEnd(34) + "status  cards  count");
for (const path of CASES) {
  try {
    const res = await fetch(base + path);
    const html = await res.text();
    const cards = (html.match(/href="\/jobs\//g) || []).length;
    const count = html.match(/font-semibold text-foreground[^>]*>([0-9]+)/);
    const total = count ? count[1] : "?";
    // The 404 view renders a big "404" (components/layout/not-found-view.tsx).
    // The empty-state text also says "tidak ditemukan", so match the marker
    // rather than the phrase.
    const notFound = /text-6xl font-extrabold text-primary[^>]*>404</.test(html);
    const broken = res.status !== 200 || notFound;
    if (broken) failures++;
    console.log(
      path.padEnd(34) +
        String(res.status).padEnd(8) +
        String(cards).padEnd(7) +
        String(total) +
        (broken ? "   <-- BROKEN" : "")
    );
  } catch (e) {
    failures++;
    console.log(path.padEnd(34) + "ERR " + e.message);
  }
}
console.log(failures === 0 ? "\nAll pages rendered cleanly." : `\n${failures} page(s) broken.`);
process.exit(failures === 0 ? 0 : 1);
