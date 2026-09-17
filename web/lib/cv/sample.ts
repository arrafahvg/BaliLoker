import { emptyCvData, newId, type CvData, type CvLang } from "./resume";

/**
 * Sample CV used by the landing-page template gallery.
 *
 * It is a real `CvData` object rendered by the exact same `CvSheet` component the
 * editor and the PDF use — so the gallery can never show a template that differs
 * from what a seeker actually gets.
 *
 * The two languages carry different (realistic Bali) examples on purpose: an
 * Indonesian speaker applying locally, and an English-speaking supervisor
 * applying to an international hotel.
 */
export function cvSampleData(lang: CvLang): CvData {
  const base = emptyCvData(lang);
  if (lang === "en") {
    return {
      ...base,
      accent: "#0f766e",
      basics: {
        fullName: "Wayan Putra Aditya",
        headline: "Front Office Supervisor",
        email: "putra.aditya@email.com",
        phone: "+62 812 3456 7890",
        city: "Badung, Bali",
        website: "",
        summary:
          "Front office supervisor with 5 years of experience in 4-star resorts across Bali. Leads a team of 8, handles guest escalations and daily revenue reporting in English and Indonesian.",
        photo: base.basics.photo,
      },
      experience: [
        {
          id: newId(),
          role: "Front Office Supervisor",
          company: "The Seminyak Beach Resort",
          location: "Badung",
          start: "Mar 2022",
          end: "",
          current: true,
          bullets: [
            "Supervise 8 front desk agents across morning, evening and night shifts.",
            "Resolve guest escalations with a 96% satisfaction score from internal reviews.",
            "Prepare daily occupancy, rate and revenue reports for management.",
          ],
        },
        {
          id: newId(),
          role: "Front Desk Agent",
          company: "Ubud Valley Hotel",
          location: "Gianyar",
          start: "Jun 2019",
          end: "Feb 2022",
          current: false,
          bullets: ["Managed check-in/check-out for up to 120 rooms per day."],
        },
      ],
      education: [
        {
          id: newId(),
          degree: "Diploma III in Hospitality Management",
          school: "Politeknik Negeri Bali",
          location: "Badung",
          start: "2016",
          end: "2019",
          notes: "",
        },
      ],
      skills: [
        { id: newId(), name: "Opera PMS", level: 5 },
        { id: newId(), name: "Guest Relations", level: 5 },
        { id: newId(), name: "Team Leadership", level: 4 },
        { id: newId(), name: "Revenue Reporting", level: 4 },
      ],
      languages: [
        { id: newId(), name: "Indonesian", level: "native" },
        { id: newId(), name: "English", level: "fluent" },
      ],
      certifications: [
        { id: newId(), name: "Service Excellence Training", issuer: "Bali Hospitality Academy", year: "2023" },
      ],
    };
  }

  return {
    ...base,
    accent: "#0f766e",
    basics: {
      fullName: "Ni Made Ayu Lestari",
      headline: "Waitress / Food & Beverage Service",
      email: "ayu.lestari@email.com",
      phone: "+62 813 2233 4455",
      city: "Denpasar, Bali",
      website: "",
      summary:
        "Waitress dengan pengalaman 3 tahun di restoran dan beach club di Bali. Terbiasa melayani tamu asing dalam Bahasa Inggris, menangani pesanan hingga 40 tamu per shift, dan menjaga standar kebersihan area layanan.",
      photo: base.basics.photo,
    },
    experience: [
      {
        id: newId(),
        role: "Waitress",
        company: "Finns Beach Club",
        location: "Canggu",
        start: "Feb 2023",
        end: "",
        current: true,
        bullets: [
          "Melayani 30-40 tamu per shift dengan standar service sequence perusahaan.",
          "Menangani pembayaran, split bill, dan pengaduan tamu dengan tenang.",
          "Membantu staf baru memahami menu, alur order, dan standar kebersihan.",
        ],
      },
      {
        id: newId(),
        role: "Service Crew",
        company: "Warung Sunset Seminyak",
        location: "Seminyak",
        start: "Jul 2021",
        end: "Jan 2023",
        current: false,
        bullets: ["Menyiapkan area layanan, menerima pesanan, dan mengantar makanan ke meja."],
      },
    ],
    education: [
      {
        id: newId(),
        degree: "SMK Perhotelan",
        school: "SMK Negeri 3 Denpasar",
        location: "Denpasar",
        start: "2018",
        end: "2021",
        notes: "Jurusan Tata Boga",
      },
    ],
    skills: [
      { id: newId(), name: "Pelayanan Tamu", level: 5 },
      { id: newId(), name: "Menu Knowledge", level: 4 },
      { id: newId(), name: "Point of Sale (POS)", level: 4 },
      { id: newId(), name: "Kerja Sama Tim", level: 5 },
    ],
    languages: [
      { id: newId(), name: "Bahasa Indonesia", level: "native" },
      { id: newId(), name: "Bahasa Inggris", level: "intermediate" },
    ],
    certifications: [
      { id: newId(), name: "Sertifikat Hygiene & Sanitasi", issuer: "Dinas Kesehatan", year: "2022" },
    ],
  };
}