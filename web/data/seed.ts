import type { Job, Category, Location, Package } from "@/types";

// ---------------------------------------------------------------------------
// Seed data. In production this layer is replaced by the Supabase data layer
// (see docs/BALI_KERJA_BUILD_SPEC.md §47). Kept local so the front end is
// fully reviewable without a backend.
// ---------------------------------------------------------------------------

// Location taxonomy (spec §19): 9 Bali regencies, each with its sub-areas.
//
// This list is the frontend fallback / review copy only — production reads the
// `job_locations` table (see `lib/repositories/public-jobs.ts`). Any edit here
// must be mirrored in `supabase/schema.sql`, `supabase/production-setup.sql`
// and a migration, otherwise the two layers drift.
//
// Every area name is a place an employer would actually type. Existing entries
// are never removed: `job_validation.ts` rejects a submission whose area is not
// in this list (AREA_INVALID), so dropping one would orphan live job rows.
export const locations: Location[] = [
  {
    slug: "badung",
    name: "Badung",
    areas: [
      "Canggu", "Seminyak", "Kuta", "Kuta Utara", "Legian", "Jimbaran", "Nusa Dua",
      "Uluwatu", "Kerobokan", "Berawa", "Pecatu", "Benoa", "Bukit", "Umalas",
      "Dalem", "Tumbak Bayuh", "Mengwi",
    ],
  },
  {
    slug: "denpasar",
    name: "Denpasar",
    areas: [
      "Sanur", "Renon", "Kuta", "Sumerta", "Denpasar Barat", "Denpasar Timur",
      "Denpasar Selatan", "Denpasar Utara", "Pemecut", "Ketewel",
    ],
  },
  {
    slug: "gianyar",
    name: "Gianyar",
    areas: [
      "Ubud", "Sukawati", "Tegallalang", "Payangan", "Tampaksiring", "Tenganan",
      "Batuan", "Blahbatuh", "Kedewatan",
    ],
  },
  {
    slug: "tabanan",
    name: "Tabanan",
    areas: ["Tanah Lot", "Soka", "Jatiluwih", "Sayan", "Selat", "Perancak"],
  },
  {
    slug: "buleleng",
    name: "Buleleng",
    areas: ["Singaraja", "Lovina", "Seririt", "Pemuteran", "Tejakula", "Sawan", "Gitgit"],
  },
  {
    slug: "bangli",
    name: "Bangli",
    areas: ["Kintamani", "Bedugul", "Bangli", "Sukawana"],
  },
  {
    slug: "jembrana",
    name: "Jembrana",
    areas: ["Negara", "Medewi", "Loloat", "Pengambengan", "Gilimanuk", "Banyuwedang"],
  },
  {
    slug: "karangasem",
    name: "Karangasem",
    areas: ["Amed", "Candidasa", "Padangbai", "Mangkun", "Tulamben", "Seraya"],
  },
  {
    slug: "klungkung",
    name: "Klungkung",
    areas: ["Nusa Penida", "Nusa Lembongan", "Nusa Ceningan", "Klungkung", "Kusamba", "Gelgel", "Tangkas"],
  },
];

/**
 * Category taxonomy (spec §20).
 *
 * Mirrors the `job_categories` seed in `supabase/schema.sql` and
 * `supabase/production-setup.sql` — keep all of them in step.
 *
 * `name` is the INDONESIAN label and `name_en` the English one (migration 029).
 * Before that, `name` held English text and `name_en` was empty for every row,
 * so English visitors saw Indonesian category names. Read them through
 * `categoryLabel()` (lib/category-label.ts) rather than picking one directly.
 *
 * `internship` and `remote` were removed in migration 029: both had zero jobs and
 * duplicated axes that already exist — "Internship" is a job_type, and remote
 * work is the `jobs.work_mode` column.
 */
export const categories: Category[] = [
  { slug: "hospitality-tourism", name: "Perhotelan & Pariwisata", name_en: "Hospitality & Tourism", icon: "Palmtree" },
  { slug: "hotel-villa", name: "Hotel & Vila", name_en: "Hotel & Villa", icon: "Building2" },
  { slug: "restaurant-fnb", name: "Restoran & F&B", name_en: "Restaurant & F&B", icon: "UtensilsCrossed" },
  { slug: "retail", name: "Ritel", name_en: "Retail", icon: "ShoppingBag" },
  { slug: "sales", name: "Penjualan", name_en: "Sales", icon: "TrendingUp" },
  { slug: "marketing", name: "Pemasaran", name_en: "Marketing", icon: "Megaphone" },
  { slug: "administration", name: "Administrasi", name_en: "Administration", icon: "FileText" },
  { slug: "finance-accounting", name: "Keuangan & Akuntansi", name_en: "Finance & Accounting", icon: "Calculator" },
  { slug: "human-resources", name: "Sumber Daya Manusia", name_en: "Human Resources", icon: "Users" },
  { slug: "it-technology", name: "TI & Teknologi", name_en: "IT & Technology", icon: "Laptop" },
  { slug: "design-creative", name: "Desain & Kreatif", name_en: "Design & Creative", icon: "Palette" },
  { slug: "education", name: "Pendidikan", name_en: "Education", icon: "GraduationCap" },
  { slug: "healthcare", name: "Kesehatan", name_en: "Healthcare", icon: "HeartPulse" },
  { slug: "engineering", name: "Teknik & Rekayasa", name_en: "Engineering", icon: "Wrench" },
  { slug: "construction", name: "Konstruksi", name_en: "Construction", icon: "HardHat" },
  { slug: "logistics", name: "Logistik", name_en: "Logistics", icon: "Truck" },
  { slug: "customer-service", name: "Layanan Pelanggan", name_en: "Customer Service", icon: "Headphones" },
  { slug: "security", name: "Keamanan", name_en: "Security", icon: "ShieldCheck" },
  { slug: "driver", name: "Pengiriman & Supir", name_en: "Driving", icon: "Car" },
  { slug: "freelance", name: "Lepas Bebas", name_en: "Freelance", icon: "Briefcase" },
  { slug: "property-maintenance", name: "Properti & Pemeliharaan", name_en: "Property & Maintenance", icon: "Home" },
  { slug: "housekeeping", name: "Housekeeping", name_en: "Housekeeping", icon: "Sparkles" },
  { slug: "spa-wellness", name: "Spa & Wellness", name_en: "Spa & Wellness", icon: "Flower2" },
  { slug: "accounting-tax", name: "Akuntansi & Perpajakan", name_en: "Accounting & Tax", icon: "Receipt" },
  { slug: "legal-compliance", name: "Hukum & Kepatuhan", name_en: "Legal & Compliance", icon: "Scale" },
  { slug: "procurement", name: "Pengadaan", name_en: "Procurement", icon: "ShoppingCart" },
  { slug: "content-social-media", name: "Konten & Media Sosial", name_en: "Content & Social Media", icon: "Camera" },
  { slug: "translation", name: "Penerjemahan", name_en: "Translation", icon: "Languages" },
  { slug: "teaching", name: "Mengajar", name_en: "Teaching", icon: "BookOpen" },
  { slug: "beauty-wellness", name: "Kecantikan", name_en: "Beauty", icon: "Scissors" },
  { slug: "fitness-yoga", name: "Fitness & Yoga", name_en: "Fitness & Yoga", icon: "Dumbbell" },
  { slug: "agriculture", name: "Pertanian", name_en: "Agriculture", icon: "Sprout" },
];

export const jobTypes = ["Full-time", "Part-time", "Contract", "Temporary", "Internship", "Freelance", "Daily Worker"];
export const experienceLevels = ["Entry Level", "Junior", "Mid", "Senior", "Manager", "Director"];
export const educationLevels = ["SMA/SMK", "Diploma", "S1", "S2", "Tidak ada syarat"];
export const workModes = ["remote", "onsite", "hybrid"] as const;

export const packages: Package[] = [
  {
    id: "basic",
    key: "pkg_basic",
    price: 5000,
    durationDays: 30,
    featuredDays: 0,
    tier: "normal",
    tagline: "Standard listing",
    features: ["Standard listing", "Search visibility", "Job detail page", "30 days live"],
    promoPrice: null,
    promoPercent: null,
  },
  {
    id: "featured",
    key: "pkg_featured",
    price: 15000,
    durationDays: 30,
    featuredDays: 7,
    tier: "featured",
    tagline: "7 days featured",
    features: ["Featured badge", "Priority placement", "Highlighted card", "Homepage featured section", "7 days featured + 30 days live"],
    promoPrice: null,
    promoPercent: null,
  },
  {
    id: "premium",
    key: "pkg_premium",
    price: 35000,
    durationDays: 30,
    featuredDays: 30,
    tier: "premium",
    tagline: "30 days premium",
    features: ["Premium badge", "Highest listing priority", "Priority search placement", "Premium visual treatment", "Homepage priority", "30 days premium + 30 days live"],
    promoPrice: null,
    promoPercent: null,
  },
];

export const jobs: Job[] = [
  {
    id: "j1", slug: "villa-manager-canggu", title: "Villa Manager", company: "Puri Tirta Villas",
    logo: "https://images.unsplash.com/photo-1582719508461-939c9a6e6d3f?w=160&h=160&fit=crop",
    categorySlug: "hotel-villa", category: "Hotel & Villa", type: "Full-time",
    regency: "Badung", area: "Canggu", salaryMin: 8000000, salaryMax: 12000000, salaryVisible: true,
    experience: "Senior", education: "Diploma", positions: 1, workMode: "onsite", tier: "premium", publishedDaysAgo: 1,
    deadline: "2026-09-30",
    description: "Kami mencari Villa Manager berpengalaman untuk mengelola operasional harian villa mewah kami di Canggu.",
    responsibilities: ["Mengawasi operasional villa harian", "Mengelola tim staf 15+ orang", "Memastikan kepuasan tamu", "Mengelola anggaran dan inventaris"],
    requirements: ["Pengalaman min. 3 tahun sebagai villa manager", "Bahasa Inggris aktif", "Kemampuan kepemimpinan", "Bersedia tinggal di area Canggu"],
    benefits: ["Asrama disediakan", "BPJS", "Bonus kinerja", "Makan 3x sehari"],
    skills: ["Leadership", "Hospitality", "English", "Operations"], languages: ["Indonesia", "English"],
    applyMethods: { whatsapp: "6281234567890", email: "hr@puritirta.com", url: "", web: false },
    companyDesc: "Puri Tirta Villas mengelola koleksi villa mewah di sepanjang pesisir Canggu.",
    website: "https://puritirta.example", instagram: "@puritirtavillas",
  },
  {
    id: "j2", slug: "barista-semiyak", title: "Barista", company: "Anomali Coffee",
    logo: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=160&h=160&fit=crop",
    categorySlug: "restaurant-fnb", category: "Restaurant & F&B", type: "Full-time",
    regency: "Badung", area: "Seminyak", salaryMin: 3500000, salaryMax: 5000000, salaryVisible: true,
    experience: "Junior", education: "SMA/SMK", positions: 3, workMode: "onsite", tier: "featured", publishedDaysAgo: 2,
    deadline: "2026-09-20",
    description: "Bergabunglah dengan tim Anomali Coffee sebagai barista. Kami mencari individu yang antusias dengan kopi dan pelayanan pelanggan.",
    responsibilities: ["Menyiapkan minuman kopi", "Melayani pelanggan", "Menjaga kebersihan area", "Mengelola kasir"],
    requirements: ["Pengalaman barista min. 1 tahun (diutamakan)", "Sikap ramah", "Bisa bekerja shift", "Semangat belajar"],
    benefits: ["Tips harian", "Pelatihan kopi", "Diskon produk", "Fleksibel"],
    skills: ["Barista", "Latte Art", "Customer Service"], languages: ["Indonesia", "English"],
    applyMethods: { whatsapp: "6281234567891", email: "", url: "https://anomali.example/careers", web: false },
    companyDesc: "Anomali Coffee adalah jaringan kafe spesialti terkemuka di Bali.",
    website: "https://anomali.example", instagram: "@anomalicoffee",
  },
  {
    id: "j3", slug: "frontend-developer-remote", title: "Frontend Developer (React)", company: "Bali Tech Studio",
    logo: "https://images.unsplash.com/photo-1517694712202-14dd9538aa7c?w=160&h=160&fit=crop",
    categorySlug: "it-technology", category: "IT & Technology", type: "Full-time",
    regency: "Denpasar", area: "Renon", salaryMin: 10000000, salaryMax: 18000000, salaryVisible: true,
    experience: "Mid", education: "S1", positions: 2, workMode: "hybrid", tier: "premium", publishedDaysAgo: 3,
    deadline: "2026-10-15",
    description: "Kami mencari Frontend Developer berpengalaman untuk membangun produk SaaS kami. Bekerja hybrid dari Denpasar atau remote di Bali.",
    responsibilities: ["Mengembangkan UI dengan React", "Kolaborasi dengan tim desain", "Optimasi performa aplikasi", "Code review"],
    requirements: ["Pengalaman React min. 2 tahun", "Menguasai TypeScript", "Pemahaman Tailwind CSS", "Portofolio proyek"],
    benefits: ["Remote friendly", "Asuransi kesehatan", "BPJS", "Annual leave 12 hari"],
    skills: ["React", "TypeScript", "Tailwind", "REST API"], languages: ["Indonesia", "English"],
    applyMethods: { whatsapp: "", email: "jobs@balitech.example", url: "", web: false },
    companyDesc: "Bali Tech Studio membangun produk digital untuk pasar Asia Tenggara.",
    website: "https://balitech.example", instagram: "@balitechstudio",
  },
  {
    id: "j4", slug: "surf-instructor-uluwatu", title: "Surf Instructor", company: "Uluwatu Surf School",
    logo: "https://images.unsplash.com/photo-1502680392761-6941b9dc3899?w=160&h=160&fit=crop",
    categorySlug: "hospitality-tourism", category: "Hospitality & Tourism", type: "Part-time",
    regency: "Badung", area: "Uluwatu", salaryMin: 2500000, salaryMax: 4500000, salaryVisible: true,
    experience: "Mid", education: "SMA/SMK", positions: 4, workMode: "onsite", tier: "featured", publishedDaysAgo: 4,
    deadline: "2026-09-25",
    description: "Ajari tamu berselancar di spot terbaik Uluwatu. Sertifikasi instruktur akan menjadi nilai tambah.",
    responsibilities: ["Mengajar pelajaran surfing", "Memastikan keselamatan tamu", "Menjaga peralatan", "Promosi layanan"],
    requirements: ["Pengalaman surfing min. 5 tahun", "Sertifikasi lifesaving (diutamakan)", "Bahasa Inggris aktif", "Ramah & sabar"],
    benefits: ["Fleksibel", "Tips", "Akses peralatan", "Sertifikasi"],
    skills: ["Surfing", "Lifesaving", "English", "Teaching"], languages: ["Indonesia", "English"],
    applyMethods: { whatsapp: "6281234567892", email: "", url: "", web: false },
    companyDesc: "Sekolah selancar terkemuka di Uluwatu.",
    website: "", instagram: "@uluwatusurf",
  },
  {
    id: "j5", slug: "marketing-specialist-ubud", title: "Digital Marketing Specialist", company: "Ubud Wellness Co.",
    logo: "https://images.unsplash.com/photo-1573497620053-ea5300f94f21?w=160&h=160&fit=crop",
    categorySlug: "marketing", category: "Marketing", type: "Full-time",
    regency: "Gianyar", area: "Ubud", salaryMin: 7000000, salaryMax: 11000000, salaryVisible: true,
    experience: "Mid", education: "S1", positions: 1, workMode: "hybrid", tier: "normal", publishedDaysAgo: 5,
    deadline: "2026-09-28",
    description: "Kelola kampanye digital untuk brand wellness kami yang sedang berkembang di Ubud.",
    responsibilities: ["Mengelola iklan Meta & Google", "Membuat konten sosial media", "Analisis performa kampanye", "SEO"],
    requirements: ["Pengalaman digital marketing 2+ tahun", "Menguasai Meta Ads", "Kemampuan analitis", "Portofolio kampanye"],
    benefits: ["Wellness allowance", "Yoga gratis", "BPJS", "Remote 2 hari/minggu"],
    skills: ["Meta Ads", "Google Ads", "SEO", "Analytics"], languages: ["Indonesia", "English"],
    applyMethods: { whatsapp: "6281234567893", email: "hello@ubudwellness.example", url: "", web: false },
    companyDesc: "Brand wellness dan produk alami berbasis di Ubud.",
    website: "https://ubudwellness.example", instagram: "@ubudwellness",
  },
  {
    id: "j6", slug: "housekeeping-kuta", title: "Housekeeping Staff", company: "Grand Kuta Resort",
    logo: "https://images.unsplash.com/photo-1566073771259-6a8506096545?w=160&h=160&fit=crop",
    categorySlug: "hotel-villa", category: "Hotel & Villa", type: "Full-time",
    regency: "Badung", area: "Kuta", salaryMin: 2800000, salaryMax: 3500000, salaryVisible: true,
    experience: "Entry Level", education: "SMA/SMK", positions: 8, workMode: "onsite", tier: "normal", publishedDaysAgo: 6,
    deadline: "2026-09-18",
    description: "Bergabunglah dengan tim housekeeping resort bintang 4 kami di Kuta.",
    responsibilities: ["Membersihkan kamar tamu", "Menyiapkan amenitas", "Melaporkan kerusakan", "Bekerja sesuai standar"],
    requirements: ["Jujur & teliti", "Bisa bekerja shift", "Bersih dan rapi", "Pengalaman (diutamakan)"],
    benefits: ["Makan 3x", "Asrama", "BPJS", "Service charge"],
    skills: ["Housekeeping", "Attention to detail"], languages: ["Indonesia"],
    applyMethods: { whatsapp: "6281234567894", email: "", url: "", web: false },
    companyDesc: "Resort bintang 4 di jantung Kuta.",
    website: "", instagram: "@grandkutaresort",
  },
  {
    id: "j7", slug: "yoga-teacher-sanur", title: "Yoga Teacher", company: "Sanur Yoga Shala",
    logo: "https://images.unsplash.com/photo-1545205597-3d9f1644055e?w=160&h=160&fit=crop",
    categorySlug: "hospitality-tourism", category: "Hospitality & Tourism", type: "Freelance",
    regency: "Denpasar", area: "Sanur", salaryMin: 3000000, salaryMax: 6000000, salaryVisible: false,
    experience: "Mid", education: "Tidak ada syarat", positions: 2, workMode: "onsite", tier: "normal", publishedDaysAgo: 7,
    deadline: "2026-10-01",
    description: "Mengajar kelas yoga reguler di shala kami di Sanur. Sertifikasi Yoga Alliance diutamakan.",
    responsibilities: ["Mengajar kelas reguler", "Membuat urutan kelas", "Membantu retreat", "Promosi kelas"],
    requirements: ["Sertifikasi Yoga Alliance 200hr", "Pengalaman mengajar 1+ tahun", "Bahasa Inggris", "Ramah"],
    benefits: ["Kelas gratis", "Komisi retreat", "Fleksibel"],
    skills: ["Yoga", "Teaching", "English"], languages: ["Indonesia", "English"],
    applyMethods: { whatsapp: "6281234567895", email: "", url: "", web: false },
    companyDesc: "Yoga shala komunitas di tepi pantai Sanur.",
    website: "", instagram: "@sanuryoga",
  },
  {
    id: "j8", slug: "driver-nusa-dua", title: "Private Driver", company: "Bali Premium Transfers",
    logo: "https://images.unsplash.com/photo-1449965408869-eaa3f722f3c5?w=160&h=160&fit=crop",
    categorySlug: "driver", category: "Driver", type: "Full-time",
    regency: "Badung", area: "Nusa Dua", salaryMin: 4000000, salaryMax: 7000000, salaryVisible: true,
    experience: "Entry Level", education: "SMA/SMK", positions: 5, workMode: "onsite", tier: "normal", publishedDaysAgo: 8,
    deadline: "2026-09-22",
    description: "Mengantar tamu hotel ke destinasi wisata di Bali dengan kendaraan perusahaan.",
    responsibilities: ["Mengantar tamu", "Menjaga kendaraan", "Pelayanan ramah", "Rute efisien"],
    requirements: ["SIM A valid", "Pengalaman mengemudi di Bali", "Bahasa Inggris dasar", "Ramah"],
    benefits: ["Kendaraan disediakan", "BBM", "Tips", "BPJS"],
    skills: ["Driving", "English (basic)", "Customer Service"], languages: ["Indonesia", "English"],
    applyMethods: { whatsapp: "6281234567896", email: "", url: "", web: false },
    companyDesc: "Layanan transfer premium untuk tamu hotel di Bali.",
    website: "", instagram: "@balipremiumtransfers",
  },
  {
    id: "j9", slug: "graphic-designer-remote", title: "Graphic Designer", company: "Island Creative",
    logo: "https://images.unsplash.com/photo-1626785774573-4b7996d9b3e5?w=160&h=160&fit=crop",
    categorySlug: "design-creative", category: "Design & Creative", type: "Freelance",
    regency: "Gianyar", area: "Ubud", salaryMin: 5000000, salaryMax: 9000000, salaryVisible: true,
    experience: "Mid", education: "Diploma", positions: 1, workMode: "remote", tier: "normal", publishedDaysAgo: 9,
    deadline: "2026-10-05",
    description: "Desain branding dan konten untuk klien hospitality di Bali. Posisi remote-friendly.",
    responsibilities: ["Desain branding", "Konten sosial media", "Materi cetak", "Kolaborasi tim"],
    requirements: ["Portofolio desain", "Menguasai Figma & Adobe", "Kreativitas", "Tepat waktu"],
    benefits: ["Remote", "Fleksibel", "Proyek menarik"],
    skills: ["Figma", "Illustrator", "Photoshop", "Branding"], languages: ["Indonesia", "English"],
    applyMethods: { whatsapp: "", email: "create@islandcreative.example", url: "", web: false },
    companyDesc: "Studio kreatif untuk brand hospitality Bali.",
    website: "https://islandcreative.example", instagram: "@islandcreative",
  },
  {
    id: "j10", slug: "chef-de-partie-jimbaran", title: "Chef de Partie", company: "Jimbaran Bay Grill",
    logo: "https://images.unsplash.com/photo-1577219491135-ce3957608cd9?w=160&h=160&fit=crop",
    categorySlug: "restaurant-fnb", category: "Restaurant & F&B", type: "Full-time",
    regency: "Badung", area: "Jimbaran", salaryMin: 5000000, salaryMax: 7500000, salaryVisible: true,
    experience: "Mid", education: "SMA/SMK", positions: 2, workMode: "onsite", tier: "normal", publishedDaysAgo: 10,
    deadline: "2026-09-19",
    description: "Memimpin stasiun dapur di restoran seafood tepi pantai kami di Jimbaran.",
    responsibilities: ["Memimpin stasiun dapur", "Persiapan menu", "Kebersihan dapur", "Bimbingan staf junior"],
    requirements: ["Pengalaman dapur 3+ tahun", "Pemahaman seafood (diutamakan)", "Bisa bekerja shift", "Higienis"],
    benefits: ["Makan staff", "Service charge", "BPJS", "Pelatihan"],
    skills: ["Cooking", "Kitchen Management", "Seafood"], languages: ["Indonesia", "English"],
    applyMethods: { whatsapp: "6281234567897", email: "", url: "", web: false },
    companyDesc: "Restoran seafood ikonik di Jimbaran Bay.",
    website: "", instagram: "@jimbaranbaygrill",
  },
];

export const getJobBySlug = (slug: string): Job | undefined => jobs.find((j) => j.slug === slug);
export const getCategoryBySlug = (slug: string): Category | undefined => categories.find((c) => c.slug === slug);
export const getLocationBySlug = (slug: string): Location | undefined => locations.find((l) => l.slug === slug);
export const getPackageById = (id: string): Package | undefined => packages.find((p) => p.id === id);

export function jobsByCategory(slug: string): Job[] {
  return jobs.filter((j) => (j.categorySlugs ?? [j.categorySlug]).includes(slug));
}

export function jobsByLocation(slug: string): Job[] {
  const loc = getLocationBySlug(slug);
  if (!loc) return [];
  return jobs.filter((j) => loc.name === j.regency || loc.areas.includes(j.area));
}

export function formatIDR(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "";
  return "Rp" + Number(n).toLocaleString("id-ID");
}