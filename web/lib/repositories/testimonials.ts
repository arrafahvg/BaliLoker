import "server-only";

import { createPublicReadClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { unstable_cache } from "next/cache";
import type { PublicTestimonial, TestimonialRow } from "@/types/database";

/**
 * Built-in fallback seed testimonials.
 * Used if the database table has not yet been populated or during initial staging setup.
 */
export const SEED_TESTIMONIALS: PublicTestimonial[] = [
  {
    id: "seed-1",
    name: "Kadek Arya",
    roleId: "Barista di Canggu",
    roleEn: "Barista in Canggu",
    company: "Revolver Espresso",
    avatarUrl: null,
    rating: 5,
    tag: "seeker",
    contentId: "Dapat kerja barista di Canggu hanya dalam 3 hari lewat BaliKerja. Lamar langsung via WhatsApp tanpa ribet bikin akun atau bayar biaya apapun. Sangat membantu pencari kerja lokal Bali!",
    contentEn: "Found a barista job in Canggu in just 3 days through BaliKerja. Applied directly via WhatsApp with zero hassle—no forced account sign-up and completely free. Truly empowering for local job seekers!",
    displayOrder: 1,
  },
  {
    id: "seed-2",
    name: "Sarah Jenkins",
    roleId: "General Manager",
    roleEn: "General Manager",
    company: "Boutique Resort Ubud",
    avatarUrl: null,
    rating: 5,
    tag: "employer",
    contentId: "Pasang lowongan di BaliKerja prosesnya cepat dan transparan. Dalam 24 jam kami langsung menerima kandidat-kandidat berkualitas dari area Ubud dan Gianyar. Tim admin juga sangat responsif saat verifikasi.",
    contentEn: "Posting a vacancy on BaliKerja was fast and transparent. Within 24 hours we received top-tier candidates from Ubud and Gianyar. The admin team was also extremely responsive during verification.",
    displayOrder: 2,
  },
  {
    id: "seed-3",
    name: "Ni Made Dwi Lestari",
    roleId: "Front Office Staff",
    roleEn: "Front Desk Staff",
    company: "Hotel Bintang 4 Nusa Dua",
    avatarUrl: null,
    rating: 5,
    tag: "seeker",
    contentId: "Suka banget dengan filter lokasinya yang spesifik per area Bali. Informasi gaji dan kualifikasinya jelas, jadi nggak buang-buang waktu saat melamar. Sekarang sudah resmi bekerja di hotel impian!",
    contentEn: "I love the area-specific location filters across Bali. Salary expectations and job criteria are crystal clear, so there is no wasted effort. Now happily working at my dream hotel in Nusa Dua!",
    displayOrder: 3,
  },
  {
    id: "seed-4",
    name: "Wayan Sukadana",
    roleId: "Owner & Founder",
    roleEn: "Owner & Founder",
    company: "Warung & Cafe Seminyak",
    avatarUrl: null,
    rating: 5,
    tag: "employer",
    contentId: "Sangat puas pasang loker di BaliKerja. Harganya terjangkau dan pelamar yang masuk relevan dengan kebutuhan dapur kami. Solusi terbaik untuk rekrutmen UMKM dan hospitality di Bali.",
    contentEn: "Very satisfied posting on BaliKerja. The pricing is affordable and the applicants matched our kitchen needs perfectly. The best hiring solution for local businesses and hospitality in Bali.",
    displayOrder: 4,
  },
  {
    id: "seed-5",
    name: "Gede Bayu Pratama",
    roleId: "Graphic Designer & Social Media",
    roleEn: "Graphic Designer & Social Media",
    company: "Creative Studio Denpasar",
    avatarUrl: null,
    rating: 5,
    tag: "seeker",
    contentId: "Fitur CV Maker di BaliKerja juga sangat praktis buat bikin CV cepat langsung dari HP. Berkat itu, lamaran saya langsung direspons positif oleh agency di Denpasar. Recommended 100%!",
    contentEn: "The CV Maker on BaliKerja made it so simple to build a professional CV straight from my phone. My application received an immediate callback from a creative studio in Denpasar. Highly recommended!",
    displayOrder: 5,
  },
];

/**
 * Fetch raw active testimonials from Supabase using public read client.
 */
async function fetchPublicTestimonials(): Promise<PublicTestimonial[]> {
  try {
    const supabase = createPublicReadClient();
    const { data, error } = await supabase
      .from("testimonials")
      .select("id, name, role_id, role_en, company, avatar_url, rating, tag, content_id, content_en, display_order")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      // If table doesn't exist yet or fails, fallback to seed array gracefully
      return SEED_TESTIMONIALS;
    }

    if (!data || data.length === 0) {
      return SEED_TESTIMONIALS;
    }

    return (data as TestimonialRow[]).map((row) => ({
      id: row.id,
      name: row.name,
      roleId: row.role_id,
      roleEn: row.role_en || "",
      company: row.company,
      avatarUrl: row.avatar_url,
      rating: Number(row.rating) || 5,
      tag: row.tag || "seeker",
      contentId: row.content_id,
      contentEn: row.content_en || "",
      displayOrder: Number(row.display_order) || 0,
    }));
  } catch {
    return SEED_TESTIMONIALS;
  }
}

/**
 * Active testimonials cached for 120s with ISR.
 */
export const getPublicTestimonials = unstable_cache(
  async (): Promise<PublicTestimonial[]> => fetchPublicTestimonials(),
  ["public-testimonials-v1"],
  { revalidate: 120 }
);

/**
 * Admin: fetch all testimonials (both active and inactive) for management.
 */
export async function getAdminTestimonials(): Promise<TestimonialRow[]> {
  const { data, error } = await supabaseAdmin
    .from("testimonials")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    // If the table doesn't exist yet in the database, return mock rows based on SEED_TESTIMONIALS
    const now = new Date().toISOString();
    return SEED_TESTIMONIALS.map((s) => ({
      id: s.id,
      name: s.name,
      role_id: s.roleId,
      role_en: s.roleEn,
      company: s.company,
      avatar_url: s.avatarUrl,
      rating: s.rating,
      tag: s.tag,
      content_id: s.contentId,
      content_en: s.contentEn,
      is_active: true,
      display_order: s.displayOrder,
      created_at: now,
      updated_at: now,
    }));
  }

  return (data ?? []) as TestimonialRow[];
}
