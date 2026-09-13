import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load env from web/.env.local (service-role only, never committed).
const env = {};
for (const line of fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)="?(.*?)"?$/);
  if (m) env[m[1]] = m[2];
}

const URL = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL || !KEY) {
  console.error("Missing SUPABASE env in web/.env.local");
  process.exit(1);
}
const STAGING_URL = "https://zkmlflyxgrvplvfqwvpp.supabase.co";
const PROD_URL = "https://gahusuyqowyruuxinbcl.supabase.co";
if (URL !== STAGING_URL && !env.ALLOW_PRODUCTION) {
  console.error(`REFUSING: importer defaults to STAGING (${STAGING_URL}). Target ${URL} is not staging. Set ALLOW_PRODUCTION=1 to explicitly write to PRODUCTION (${PROD_URL}).`);
  process.exit(1);
}
const sb = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const USER_CONTACT_NAME = "BaliKerja";
const USER_EMAIL = "arrafahvega@gmail.com";
const USER_PHONE = "6282114421125";

// ---- Cloudflare email-protection decoder -----------------------------------
function decodeCfEmail(href) {
  const hex = href.replace(/^\/#?/, "").replace(/.*email-protection#/, "");
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0 || hex.length < 4) return null;
  let out = "";
  const key = parseInt(hex.slice(0, 2), 16);
  for (let i = 2; i < hex.length; i += 2) {
    out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
  }
  return /^[^@\s]+@[^@\s]+$/.test(out) ? out : null;
}

async function fetchApplyEmail(url) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return null;
    const html = await res.text();
    const m = html.match(/\/redirect\/cdn-cgi\/l\/email-protection#([0-9a-f]+)/i)
      || html.match(/\/cdn-cgi\/l\/email-protection#([0-9a-f]+)/i);
    return m ? decodeCfEmail(m[1]) : null;
  } catch {
    return null;
  }
}

function htmlPara(text) {
  return text.split(/\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${p}</p>`).join("");
}

// ---- Job data (sourced from hhrmabali.com) ---------------------------------
const J = (o) => o;
const JOBS = [
  J({ company: "Arcadia Restaurant", title: "Pastry & Bakery (Daily Worker)", categorySlug: "restaurant-fnb", type: "Daily Worker", regency: "gianyar", area: "Ubud", deadline: "2026-10-12", packageCode: "BASIC",
    sourceUrl: "https://www.hhrmabali.com/arcadia-restaurant-pastry-bakery-daily-worker/",
    description: "Arcadia restaurant is all about casual fine dining in an oh-so relaxed environment. A fusion of culture, tradition and an abiding passion for fine food, made with the finest and freshest ingredients around.",
    responsibilities: [],
    requirements: ["Have experience in pastry or bakery production within a high-volume restaurant, hotel, or bakery setting.", "Maintain a clean and safe working area following food safety and hygiene standards.", "Capable of assisting pastry chefs and bakers with preparation, ingredient handling, and basic baking tasks.", "Effective team player with a cooperative attitude to support the kitchen staff.", "Able to work effectively in a fast-paced and high-pressure environment.", "Available to join immediately."],
    benefits: [], skills: ["Pastry", "Baking", "Food Safety"], languages: [], applyWhatsapp: "6281338739019", experience: "Min. 1 year in pastry/bakery" }),
  J({ company: "Bali Realty Holiday Villas", title: "Housekeeping", categorySlug: "hotel-villa", type: "Full-time", regency: "badung", area: "Seminyak", deadline: "2026-10-12", packageCode: "FEATURED",
    sourceUrl: "https://www.hhrmabali.com/bali-realty-holiday-villas-housekeeping/",
    description: "Bali Realty Holiday Villas is a property management company specializing in villa rental, villa marketing, and holiday villa management across Bali. We are committed to delivering exceptional experiences for property owners, clients, and guests, while maintaining high standards in service, marketing performance, and property care. Currently managing around 50 villas in Bali, we are looking for a potential candidate for the Housekeeping position.",
    responsibilities: [],
    requirements: ["Minimum 1 year experience at the same position.", "Good English both oral & written.", "Guest service oriented.", "Honest & attention to detail.", "Good communication skill.", "Good team player.", "Able to work under pressure."],
    benefits: [], skills: ["Housekeeping", "Guest Service"], languages: ["English"], applyWhatsapp: null, experience: "Min. 1 year" }),
  J({ company: "Bali Realty Holiday Villas", title: "Butler", categorySlug: "hotel-villa", type: "Full-time", regency: "badung", area: "Seminyak", deadline: "2026-10-12", packageCode: "BASIC",
    sourceUrl: "https://www.hhrmabali.com/bali-realty-holiday-villas-butler-seminyak/",
    description: "Bali Realty Holiday Villas is a property management company specializing in villa rental, villa marketing, and holiday villa management across Bali. We are committed to delivering exceptional experiences for property owners, clients, and guests. We currently manage around 50 villas in Bali and are still looking for a potential candidate to fill up the Butler position.",
    responsibilities: [],
    requirements: ["Minimum 1 year experience at the same position.", "Good English both oral & written.", "Guest service oriented.", "Honest & attention to detail.", "Good communication skill.", "Good team player.", "Able to work under pressure."],
    benefits: [], skills: ["Butler Service", "Guest Service"], languages: ["English"], applyWhatsapp: null, experience: "Min. 1 year" }),
  J({ company: "Bali Realty Holiday Villas", title: "Admin & Office Legal", categorySlug: "administration", type: "Full-time", regency: "badung", area: "Seminyak", deadline: "2026-10-12", packageCode: "BASIC",
    sourceUrl: "https://www.hhrmabali.com/bali-realty-holiday-villas-legal-admin/",
    description: "Bali Realty Holiday Villas is a property management company specializing in villa rental, villa marketing, and holiday villa management across Bali. We currently manage around 50 villas in Bali and are still looking for a potential candidate to fill up the Admin and Office Legal position.",
    responsibilities: [],
    requirements: ["Minimum 1 year experience at the same position.", "Master for OSS and Villa Legal.", "Good English both oral & written.", "Honest & attention to detail.", "Good communication skill.", "Good team player.", "Able to work under pressure."],
    benefits: [], skills: ["Legal Admin", "OSS", "Administration"], languages: ["English"], applyWhatsapp: null, experience: "Min. 1 year" }),
  J({ company: "Bali Realty Holiday Villas", title: "Villa Supervisor", categorySlug: "hotel-villa", type: "Full-time", regency: "badung", area: "Seminyak", deadline: "2026-10-12", packageCode: "FEATURED",
    sourceUrl: "https://www.hhrmabali.com/bali-realty-holiday-villas-villa-supervisor/",
    description: "Bali Realty Holiday Villas is a property management company specializing in villa rental, villa marketing, and holiday villa management across Bali. We currently manage around 50 villas in Bali and are still looking for a potential candidate to fill up the Villa Supervisor position.",
    responsibilities: [],
    requirements: ["Minimum 1 year experience at the same position.", "Good English both oral & written.", "Guest service oriented.", "Honest & attention to detail.", "Good communication skill.", "Good team player.", "Able to work under pressure."],
    benefits: [], skills: ["Supervision", "Villa Management", "Guest Service"], languages: ["English"], applyWhatsapp: null, experience: "Min. 1 year" }),
  J({ company: "Cocomo Canggu", title: "Valet Service (Daily Worker)", categorySlug: "hospitality-tourism", type: "Daily Worker", regency: "badung", area: "Canggu", deadline: "2026-10-12", packageCode: "BASIC",
    sourceUrl: "https://www.hhrmabali.com/cocomo-canggu-valet-service-daily-worker/",
    description: "Cocomo is a vibrant island restaurant that captures the allure of tropical living with a refined Miami soul. It is a place where laid-back luxury feels natural and palm shadows dance across pastel walls.",
    responsibilities: [],
    requirements: ["Minimum 1-2 years experience at the same position.", "Have good English & customer service.", "Fast learner & adaptable.", "Strong multitasking skills, with the ability to perform well in a fast-paced environment.", "Available to join immediately."],
    benefits: [], skills: ["Valet Service", "Customer Service"], languages: ["English"], applyWhatsapp: "6281338739019", experience: "Min. 1-2 years" }),
  J({ company: "Inka Spa Bali", title: "Therapist", categorySlug: "hospitality-tourism", type: "Full-time", regency: "gianyar", area: "Ubud", deadline: "2026-10-13", packageCode: "BASIC",
    sourceUrl: "https://www.hhrmabali.com/inka-spa-bali-therapist/",
    description: "INKA represents the essence of simplicity, natural beauty, and minimalistic elegance. We can call it a sanctuary because it is thoughtfully designed to transport people to an imaginary place.",
    responsibilities: [],
    requirements: ["Have experience in this field.", "Honest, responsible, and disciplined.", "Available to join immediately."],
    benefits: [], skills: ["Spa Therapy", "Wellness"], languages: [], applyWhatsapp: null, experience: "Relevant field experience" }),
  J({ company: "Lotis Canggu", title: "Housekeeping", categorySlug: "hotel-villa", type: "Full-time", regency: "badung", area: "Canggu", deadline: "2026-10-12", packageCode: "BASIC",
    sourceUrl: "https://www.hhrmabali.com/lotis-canggu-housekeeping/",
    description: "Lotis Canggu Bali is a stylish boutique villa offering modern comfort, a relaxing atmosphere, and easy access to Canggu beaches, cafes, restaurants, and vibrant lifestyle.",
    responsibilities: [],
    requirements: ["Male.", "Fresh graduate are welcome.", "Fluent in English (both spoken & written).", "Proactive with good attitude, high motivation, and hard working."],
    benefits: [], skills: ["Housekeeping"], languages: ["English"], applyWhatsapp: "6287830229975", experience: "Fresh graduate welcome" }),
  J({ company: "Lynked Restaurant", title: "Senior Bartender", categorySlug: "restaurant-fnb", type: "Full-time", regency: "gianyar", area: "Ubud", deadline: "2026-10-12", packageCode: "FEATURED",
    sourceUrl: "https://www.hhrmabali.com/lynked-restaurant-ubud-senior-bartender/",
    description: "Introducing Lynked Restaurant in Ubud, a cutting-edge new dining establishment that fuses the creativity of conceptual design with the art of cooking. Our menu features foods that are not only delicious but also aesthetically appealing, challenging the senses and pushing the limits of traditional eating.",
    responsibilities: [],
    requirements: ["Minimum 1-2 years experience in a similar role.", "Good knowledge of bar operations, stock control, and hygiene standards.", "Excellent bartending and cocktail-making skills.", "Able to consistently prepare beverages according to standard recipes and presentation guidelines.", "Well-groomed, professional, energetic, and service-oriented.", "Available to join immediately."],
    benefits: [], skills: ["Bartending", "Cocktails", "Bar Operations"], languages: ["English"], applyWhatsapp: "6281338739019", experience: "Min. 1-2 years" }),
  J({ company: "Lynked Restaurant", title: "Steward (Daily Worker)", categorySlug: "restaurant-fnb", type: "Daily Worker", regency: "gianyar", area: "Ubud", deadline: "2026-10-12", packageCode: "BASIC",
    sourceUrl: "https://www.hhrmabali.com/lynked-restaurant-ubud-steward-daily-worker/",
    description: "Introducing Lynked Restaurant in Ubud, a cutting-edge new dining establishment that fuses the creativity of conceptual design with the art of cooking. Our menu features foods that are not only delicious but also aesthetically appealing, challenging the senses and pushing the limits of traditional eating.",
    responsibilities: [],
    requirements: ["Minimum 1-2 years experience in a similar role.", "Good knowledge of bar operations, stock control, and hygiene standards.", "Able to consistently prepare beverages according to standard recipes and presentation guidelines.", "Well-groomed, professional, energetic, and service-oriented.", "Available to join immediately."],
    benefits: [], skills: ["Stewarding", "Bar Hygiene"], languages: [], applyWhatsapp: "6281338739019", experience: "Min. 1-2 years" }),
  J({ company: "Tama Izakaya Bali", title: "Floor Crew / Waitress & Bar Crew", categorySlug: "restaurant-fnb", type: "Full-time", regency: "badung", area: "Berawa", deadline: "2026-10-12", packageCode: "PREMIUM",
    sourceUrl: "https://www.hhrmabali.com/tama-izakaya-bali-bar/",
    description: "Izakaya and Listening Bar in Berawa, Canggu, Bali. A cozy Japanese spot in Canggu serving soulful yakitori, shareable Japanese comfort food, and fantastic drinks, all to the sound of vinyl. Bring your favorite vinyl records and feel right at home. See you at Tama Izakaya.",
    responsibilities: ["Welcome & serve guests.", "Take food & beverage orders.", "Prepare and serve alcoholic & non-alcoholic beverages.", "Operate the cashier / POS system.", "Maintain cleanliness of the dining area & bar station.", "Support smooth daily restaurant operations."],
    requirements: ["Minimum 1 year of F&B experience.", "Female candidates are preferred.", "Friendly, presentable & passionate about hospitality.", "Positive attitude & team player.", "Able to multitask in a fast-paced environment.", "Basic English communication.", "Able to operate a cashier / POS system.", "Basic knowledge of beverages is a plus.", "Willing to work weekends & public holidays."],
    benefits: [], skills: ["F&B Service", "POS", "Bartending", "Hospitality"], languages: ["English"], applyWhatsapp: "6281138233337", experience: "Min. 1 year F&B" }),
  J({ company: "Restaurant Front Office (Ubud)", title: "Restaurant Front Office / Guest Service", categorySlug: "restaurant-fnb", type: "Full-time", regency: "gianyar", area: "Ubud", deadline: "2026-10-13", packageCode: "BASIC",
    sourceUrl: "https://www.hhrmabali.com/ubud-area-vacancy-front-office/",
    description: "Be the friendly face that welcomes our guests and creates memorable experiences. Restaurant FO (front office / guest service) vacancy in the Ubud area.",
    responsibilities: ["Welcome and greet guests.", "Manage reservations.", "Host and seat guests.", "Take food & beverage orders.", "Serve food and drinks.", "Prepare bills.", "Handle cash and card payments.", "Assist guests throughout their dining experience."],
    requirements: ["Good English communication skills.", "Friendly, confident and well-presented.", "Previous restaurant/hospitality experience is preferred.", "Honest, responsible and a team player.", "Able to work flexible shifts."],
    benefits: [], skills: ["F&B Service", "Front Office", "Customer Service"], languages: ["English"], applyWhatsapp: "6281353190181", experience: "Relevant experience preferred" }),
];

function slugify(t) { return t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s-]/g, "").trim().replace(/[\s-]+/g, "-").slice(0, 60).replace(/-$/, ""); }

async function uniqueSlug(base) {
  let cand = base;
  for (let i = 0; i < 5; i++) {
    cand = i === 0 ? base : `${base}-${i + 1}`;
    const { data } = await sb.from("jobs").select("id").eq("slug", cand).maybeSingle();
    if (!data) return cand;
  }
  return `${base}-${Date.now().toString(36)}`;
}

function moderationDates(durationDays, featuredDays) {
  const start = new Date();
  const end = new Date(start); end.setUTCDate(end.getUTCDate() + durationDays);
  const fEnd = new Date(start); fEnd.setUTCDate(fEnd.getUTCDate() + featuredDays);
  return { publication_start: start.toISOString(), publication_end: end.toISOString(), featured_start: featuredDays > 0 ? start.toISOString() : null, featured_end: featuredDays > 0 ? fEnd.toISOString() : null };
}

let created = 0, skipped = 0, failed = 0;
for (const j of JOBS) {
  try {
    const [cat, type, loc, pkg] = await Promise.all([
      sb.from("job_categories").select("id").eq("slug", j.categorySlug).single().then((r) => r.data ?? null),
      sb.from("job_types").select("id").eq("name", j.type).single().then((r) => r.data ?? null),
      sb.from("job_locations").select("id,areas").eq("slug", j.regency).single().then((r) => r.data ?? null),
      sb.from("job_packages").select("id,code,price_idr,duration_days,featured_days").eq("code", j.packageCode).eq("is_active", true).single().then((r) => r.data ?? null),
    ]);
    if (!cat || !type || !loc || !pkg) throw new Error(`taxonomy missing (cat=${!!cat},type=${!!type},loc=${!!loc},pkg=${!!pkg})`);
    if (j.area && !loc.areas.includes(j.area)) throw new Error(`area invalid: ${j.area}`);

    const base = slugify(`${j.title}-${j.area}`) || `lowongan-${Date.now()}`;
    const slug = await uniqueSlug(base);
    const { data: dup } = await sb.from("jobs").select("id").eq("slug", slug).maybeSingle();
    if (dup) { console.log(`SKIP ${slug}`); skipped++; continue; }

    const nameNormalized = j.company.trim().toLowerCase().replace(/\s+/g, " ");
    let companyId = null;
    const { data: cex } = await sb.from("companies").select("id").eq("name_normalized", nameNormalized).maybeSingle();
    if (cex) companyId = cex.id;
    else { const { data: cnew } = await sb.from("companies").insert({ name: j.company.trim(), name_normalized: nameNormalized, description: j.description, website: null, instagram: null, contact_phone: null }).select("id").single(); if (cnew) companyId = cnew.id; }
    if (!companyId) throw new Error("company create failed");

    const dates = moderationDates(pkg.duration_days, pkg.featured_days);
    const { data: job, error: jerr } = await sb.from("jobs").insert({
      slug, status: "PUBLISHED", title: j.title.trim(), category_id: cat.id, type_id: type.id,
      description: htmlPara(j.description), responsibilities: j.responsibilities, requirements: j.requirements,
      benefits: j.benefits, skills: j.skills, languages: j.languages, salary_min: null, salary_max: null, salary_visible: false,
      experience: j.experience || null, education: null, positions: 1, work_mode: "onsite", deadline: j.deadline,
      location_id: loc.id, area: j.area, apply_whatsapp: j.applyWhatsapp, apply_email: null, apply_url: j.sourceUrl, apply_web: false,
      company_id: companyId, company_name: j.company.trim(), package_id: pkg.id, reviewed_at: new Date().toISOString(), rejection_reason: null, ...dates,
    }).select("id").single();
    if (jerr || !job) throw new Error(`job insert: ${jerr?.message ?? "?"}`);

    const { data: sub } = await sb.from("job_submissions").insert({
      job_id: job.id, package_id: pkg.id, contact_name: USER_CONTACT_NAME, contact_email: USER_EMAIL, contact_phone: USER_PHONE, agree_terms: true,
    }).select("id").single();
    if (sub) await sb.from("jobs").update({ submission_id: sub.id }).eq("id", job.id);

    await sb.from("audit_logs").insert({ admin_id: null, action: "CREATE_JOB", entity: "job", entity_id: job.id, new_value: { status: "PUBLISHED", bypassed_payment: true, package: pkg.code, source: "hhrmabali-import", apply_email: null } });

    console.log(`CREATED ${slug}  [${pkg.code}]  url=${j.sourceUrl}  phone=${j.applyWhatsapp ?? "none"}`);
    created++;
  } catch (e) {
    console.log(`FAILED ${j.title}: ${e.message}`);
    failed++;
  }
}
console.log(`\nDONE created=${created} skipped=${skipped} failed=${failed}`);
process.exit(failed ? 1 : 0);
