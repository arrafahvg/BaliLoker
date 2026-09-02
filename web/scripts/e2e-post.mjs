// One-off end-to-end test of the posting flow (safe to delete):
// POST /api/post-job → POST /api/payments/create → GET /api/manage/[token]
const BASE = "http://localhost:3000";

const post = await fetch(`${BASE}/api/post-job`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    title: "Test Barista E2E",
    company: "E2E Test Cafe",
    companyDescription: "Kafe uji coba.",
    description: "Lowongan uji coba end-to-end untuk memastikan alur pemasangan lowongan bekerja dengan baik.",
    responsibilities: ["Membuat kopi"],
    requirements: ["Ramah"],
    benefits: ["Uji makan"],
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
    applyWhatsapp: "628123456000",
    applyEmail: "",
    applyUrl: "",
    packageCode: "BASIC",
    contactName: "Tester",
    contactEmail: "tester@example.com",
    contactPhone: "628123456000",
    agreeTerms: true,
  }),
});
const created = await post.json();
console.log("POST /api/post-job:", post.status, JSON.stringify(created));

if (!created.ok) process.exit(1);

const pay = await fetch(`${BASE}/api/payments/create`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ submissionId: created.submissionId, managementToken: created.managementToken }),
});
const payData = await pay.json();
console.log("POST /api/payments/create:", pay.status, JSON.stringify(payData));

// Ownership check: wrong token must be rejected
const payBad = await fetch(`${BASE}/api/payments/create`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ submissionId: created.submissionId, managementToken: "wrong-token" }),
});
console.log("payments/create wrong-token (expect 403):", payBad.status);

const manage = await fetch(`${BASE}/api/manage/${created.managementToken}`);
const manageData = await manage.json();
console.log("GET /api/manage/[token]:", manage.status, JSON.stringify(manageData).slice(0, 300));
