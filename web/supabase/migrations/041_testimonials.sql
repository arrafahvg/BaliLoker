-- 041: Testimonials table & seed data for BaliKerja social proof.
-- Supports bilingual content (id & en), seeker/employer tagging, ratings,
-- avatar photos, display ordering, and admin CRUD via CMS.

create table if not exists public.testimonials (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  role_id       text not null,                      -- e.g. "Barista di Canggu"
  role_en       text not null default '',           -- e.g. "Barista in Canggu"
  company       text,                               -- optional establishment/employer
  avatar_url    text,                               -- optional photo
  rating        integer not null default 5 check (rating >= 1 and rating <= 5),
  tag           text not null default 'seeker' check (tag in ('seeker', 'employer', 'general')),
  content_id    text not null,                      -- Indonesian quote
  content_en    text not null default '',           -- English quote (falls back to content_id if blank)
  is_active     boolean not null default true,
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.testimonials enable row level security;

create index if not exists idx_testimonials_active_order 
  on public.testimonials (is_active, display_order, created_at);

-- Public read: only active testimonials are visible on the website.
drop policy if exists "public read testimonials" on public.testimonials;
create policy "public read testimonials" on public.testimonials
  for select using (is_active = true);

-- Seed realistic, high-quality Bali job seeker & employer testimonials.
insert into public.testimonials (name, role_id, role_en, company, avatar_url, rating, tag, content_id, content_en, is_active, display_order)
values
  (
    'Kadek Arya',
    'Barista di Canggu',
    'Barista in Canggu',
    'Revolver Espresso',
    null,
    5,
    'seeker',
    'Dapat kerja barista di Canggu hanya dalam 3 hari lewat BaliKerja. Lamar langsung via WhatsApp tanpa ribet bikin akun atau bayar biaya apapun. Sangat membantu pencari kerja lokal Bali!',
    'Found a barista job in Canggu in just 3 days through BaliKerja. Applied directly via WhatsApp with zero hassle—no forced account sign-up and completely free. Truly empowering for local job seekers!',
    true,
    1
  ),
  (
    'Sarah Jenkins',
    'General Manager',
    'General Manager',
    'Boutique Resort Ubud',
    null,
    5,
    'employer',
    'Pasang lowongan di BaliKerja prosesnya cepat dan transparan. Dalam 24 jam kami langsung menerima kandidat-kandidat berkualitas dari area Ubud dan Gianyar. Tim admin juga sangat responsif saat verifikasi.',
    'Posting a vacancy on BaliKerja was fast and transparent. Within 24 hours we received top-tier candidates from Ubud and Gianyar. The admin team was also extremely responsive during verification.',
    true,
    2
  ),
  (
    'Ni Made Dwi Lestari',
    'Front Office Staff',
    'Front Desk Staff',
    'Hotel Bintang 4 Nusa Dua',
    null,
    5,
    'seeker',
    'Suka banget dengan filter lokasinya yang spesifik per area Bali. Informasi gaji dan kualifikasinya jelas, jadi nggak buang-buang waktu saat melamar. Sekarang sudah resmi bekerja di hotel impian!',
    'I love the area-specific location filters across Bali. Salary expectations and job criteria are crystal clear, so there is no wasted effort. Now happily working at my dream hotel in Nusa Dua!',
    true,
    3
  ),
  (
    'Wayan Sukadana',
    'Owner & Founder',
    'Owner & Founder',
    'Warung & Cafe Seminyak',
    null,
    5,
    'employer',
    'Sangat puas pasang loker di BaliKerja. Harganya terjangkau dan pelamar yang masuk relevan dengan kebutuhan dapur kami. Solusi terbaik untuk rekrutmen UMKM dan hospitality di Bali.',
    'Very satisfied posting on BaliKerja. The pricing is affordable and the applicants matched our kitchen needs perfectly. The best hiring solution for local businesses and hospitality in Bali.',
    true,
    4
  ),
  (
    'Gede Bayu Pratama',
    'Graphic Designer & Social Media',
    'Graphic Designer & Social Media',
    'Creative Studio Denpasar',
    null,
    5,
    'seeker',
    'Fitur CV Maker di BaliKerja juga sangat praktis buat bikin CV cepat langsung dari HP. Berkat itu, lamaran saya langsung direspons positif oleh agency di Denpasar. Recommended 100%!',
    'The CV Maker on BaliKerja made it so simple to build a professional CV straight from my phone. My application received an immediate callback from a creative studio in Denpasar. Highly recommended!',
    true,
    5
  )
on conflict do nothing;
