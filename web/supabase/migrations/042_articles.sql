-- ===========================================================================
-- 042: Articles table, RLS, auto-update trigger, and storage bucket
-- ===========================================================================
-- Supports BaliKerja editorial articles (/artikel and /artikel/[slug]),
-- rich text content, SEO metadata, reading time, and admin CMS management.
-- ===========================================================================

create table if not exists public.articles (
  id                   uuid primary key default gen_random_uuid(),
  title                text not null,
  slug                 text not null unique,
  excerpt              text,
  content_html         text not null,
  content_json         jsonb,
  cover_image_url      text,
  cover_image_alt      text,
  category             text not null default 'Tips Karir',
  author_name          text not null default 'Tim BaliKerja',
  reading_time_minutes integer not null default 3 check (reading_time_minutes > 0),
  status               text not null default 'draft' check (status in ('draft', 'published')),
  seo_title            text,
  seo_description      text,
  published_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- Unique index on slug for fast lookup and integrity
create index if not exists idx_articles_slug on public.articles (slug);
-- Composite index for published article queries ordered by publish date
create index if not exists idx_articles_published_list on public.articles (status, published_at desc);
create index if not exists idx_articles_category on public.articles (category);

-- Auto-update trigger for updated_at
create or replace function public.set_articles_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_articles_updated_at on public.articles;
create trigger set_articles_updated_at
  before update on public.articles
  for each row
  execute function public.set_articles_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ---------------------------------------------------------------------------
alter table public.articles enable row level security;

-- Public (anon + authenticated) can SELECT only published articles
drop policy if exists "public read published articles" on public.articles;
create policy "public read published articles" on public.articles
  for select using (status = 'published');

-- Authenticated admins can SELECT all articles
drop policy if exists "admin read all articles" on public.articles;
create policy "admin read all articles" on public.articles
  for select to authenticated using (public.is_admin());

-- Authenticated admins can INSERT articles
drop policy if exists "admin insert articles" on public.articles;
create policy "admin insert articles" on public.articles
  for insert to authenticated with check (public.is_admin());

-- Authenticated admins can UPDATE articles
drop policy if exists "admin update articles" on public.articles;
create policy "admin update articles" on public.articles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Authenticated admins can DELETE articles
drop policy if exists "admin delete articles" on public.articles;
create policy "admin delete articles" on public.articles
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Supabase Storage: article-images bucket & policies
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('article-images', 'article-images', true)
on conflict (id) do nothing;

-- Public can read article images
drop policy if exists "public read article images" on storage.objects;
create policy "public read article images" on storage.objects
  for select using (bucket_id = 'article-images');

-- Authenticated admins can upload article images
drop policy if exists "admin upload article images" on storage.objects;
create policy "admin upload article images" on storage.objects
  for insert to authenticated with check (bucket_id = 'article-images' and public.is_admin());

-- Authenticated admins can update article images
drop policy if exists "admin update article images" on storage.objects;
create policy "admin update article images" on storage.objects
  for update to authenticated using (bucket_id = 'article-images' and public.is_admin());

-- Authenticated admins can delete article images
drop policy if exists "admin delete article images" on storage.objects;
create policy "admin delete article images" on storage.objects
  for delete to authenticated using (bucket_id = 'article-images' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Seed realistic Bali-focused career articles
-- ---------------------------------------------------------------------------
insert into public.articles (
  title,
  slug,
  excerpt,
  content_html,
  category,
  author_name,
  reading_time_minutes,
  status,
  seo_title,
  seo_description,
  published_at
)
values
  (
    'Panduan Lengkap Mencari Lowongan Kerja di Bali untuk Fresh Graduate',
    'panduan-mencari-lowongan-kerja-di-bali-fresh-graduate',
    'Simak tips praktis mencari loker di Bali untuk lulusan baru: dari sektor hospitality, retail, hingga startup digital dan tips wawancara.',
    '<h2>Memulai Karir di Pulau Dewata</h2><p>Mencari pekerjaan pertama setelah lulus kuliah atau SMK di Bali menghadirkan banyak peluang menarik. Bali tidak hanya menawarkan industri perhotelan dan pariwisata yang mendunia, tetapi juga ekosistem bisnis kreatif, kafe, retail modern, dan startup teknologi yang terus berkembang pesat.</p><h2>1. Kenali Sektor Utama di Bali</h2><p>Sebelum mengirim lamaran, pahami sektor industri yang paling aktif membuka lowongan kerja di Bali:</p><ul><li><strong>Hospitality & F&B:</strong> Resor di Nusa Dua dan Ubud, beach club di Seminyak dan Canggu, serta specialty coffee shop di Denpasar.</li><li><strong>Retail & Sales:</strong> Butik fesyen, toko oleh-oleh modern, dan distributor FMCG lokal.</li><li><strong>Kreatif & Digital:</strong> Agensi media sosial, studio desain grafis, dan software house yang melayani klien internasional.</li><li><strong>Administrasi & Operasional:</strong> Kantor akuntan, logistik vila, dan properti management.</li></ul><h2>2. Siapkan CV Sesuai Standar Industri</h2><p>Pastikan CV Anda ringkas, jelas, dan menonjolkan keterampilan komunikasi serta kemampuan bahasa asing, terutama bahasa Inggris untuk posisi front-liner. Gunakan pembuat CV profesional agar format rapi dan mudah dibaca oleh HRD.</p><h2>3. Manfaatkan Platform Lokal yang Terpercaya</h2><p>Gunakan portal kerja yang fokus pada wilayah Bali seperti BaliKerja untuk menemukan info lowongan yang telah diverifikasi oleh tim admin, sehingga Anda terhindar dari potensi penipuan lowongan kerja.</p>',
    'Tips Karir',
    'Tim BaliKerja',
    4,
    'published',
    'Panduan Loker Bali Fresh Graduate | Tips Karir BaliKerja',
    'Tips lengkap mencari lowongan kerja di Bali untuk fresh graduate. Pelajari sektor unggulan, persiapan CV, dan strategi wawancara kerja.',
    now() - interval '2 days'
  ),
  (
    'Format CV yang Disukai HRD Hotel dan Resort di Bali',
    'format-cv-disukai-hrd-hotel-resort-bali',
    'Pelajari struktur CV terbaik untuk melamar kerja di hotel berbintang, resort, dan villa di Bali agar cepat dipanggil interview.',
    '<h2>Standar Rekrutmen Perhotelan di Bali</h2><p>Industri perhotelan di Bali sangat kompetitif. Setiap posisi menarik ratusan pelamar dari seluruh Indonesia. Untuk menonjol di hadapan HRD hotel bintang 4 dan 5, CV Anda harus menyajikan informasi esensial dalam hitungan detik.</p><h2>Elemen Kunci CV Hospitality</h2><p>Berikut bagian penting yang wajib Anda cantumkan:</p><ul><li><strong>Ringkasan Profesional:</strong> Tulis 2 hingga 3 kalimat tentang pengalaman pelayanan tamu, keahlian khusus seperti sistem Fidelio atau Opera, dan etos kerja Anda.</li><li><strong>Pengalaman Kerja / OJT:</strong> Sebutkan nama properti, divisi (Front Office, F&B Service, Housekeeping, atau Culinary), serta pencapaian nyata selama bertugas.</li><li><strong>Keterampilan Bahasa:</strong> Sebutkan tingkat kefasihan bahasa Inggris dan bahasa tambahan seperti Mandarin, Jepang, atau Rusia.</li><li><strong>Sertifikasi:</strong> Cantumkan sertifikat keahlian barista, food hygiene, atau sertifikasi BNSP pariwisata jika ada.</li></ul><h2>Hindari Kesalahan Umum</h2><p>Jangan gunakan desain yang terlalu ramai atau warna-warni yang mencolok. Gunakan format bersih, tipografi yang nyaman dibaca, dan pastikan nomor kontak WhatsApp selalu aktif.</p>',
    'Panduan CV',
    'Tim BaliKerja',
    3,
    'published',
    'Format CV HRD Hotel & Resort Bali | Panduan CV BaliKerja',
    'Cara membuat CV profesional untuk melamar kerja di hotel, resort, dan villa di Bali. Panduan format, struktur, dan tips interview HRD.',
    now() - interval '5 days'
  ),
  (
    'Tren Kebutuhan Tenaga Kerja di Bali 2026: Sektor Mana yang Paling Banyak Dicari?',
    'tren-kebutuhan-tenaga-kerja-bali-2026',
    'Ulasan tren rekrutmen terbaru di Bali: lonjakan staf operasional hospitality, manajer properti vila, barista, hingga digital marketing.',
    '<h2>Perkembangan Pasar Tenaga Kerja Bali</h2><p>Memasuki tahun 2026, dinamika pasar kerja di Bali terus menunjukkan tren positif. Pembukaan berbagai destinasi wisata baru di Bali Utara dan Bali Barat serta regenerasi kawasan pariwisata utama mendorong permintaan tenaga kerja terampil di berbagai level.</p><h2>Sektor dengan Lowongan Terbanyak</h2><p>Berdasarkan data lowongan terverifikasi di BaliKerja, beberapa posisi dengan volume rekrutmen tertinggi meliputi:</p><ol><li><strong>Hospitality Operasional:</strong> Guest service agent, housekeeping supervisor, cook, dan bartender profesional.</li><li><strong>Manajemen Villa & Properti:</strong> Villa host dan property manager yang mampu mengelola booking harian serta kepuasan tamu internasional.</li><li><strong>Digital Marketing & Konten Kreator:</strong> Bisnis lokal semakin membutuhkan talenta yang piawai mengelola Instagram Reels, TikTok, dan SEO lokal.</li><li><strong>F&B Spesialis:</strong> Barista specialty coffee dan pastry chef berpengalaman untuk konsep restoran artisan.</li></ol><h2>Tips Mengambil Peluang</h2><p>Tingkatkan keahlian komunikasi antarpribadi dan adaptasi teknologi. Platform seperti BaliKerja siap membantu Anda memantau lowongan terbaru setiap hari secara gratis dan transparan.</p>',
    'Info Loker Bali',
    'Tim BaliKerja',
    4,
    'published',
    'Tren Pasar Kerja Bali 2026 | Info Loker BaliKerja',
    'Analisis tren kebutuhan tenaga kerja dan sektor terpopuler di Bali tahun 2026. Temukan peluang karir terbaik di pulau Bali.',
    now() - interval '8 days'
  )
on conflict (slug) do nothing;
