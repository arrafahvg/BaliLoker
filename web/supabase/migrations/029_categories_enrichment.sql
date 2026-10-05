-- ===========================================================================
-- 029 — Job categories: bilingual names, 12 new Bali categories, drop
--        `internship` + `remote`
-- ===========================================================================
-- Three changes:
--
-- 1. BILINGUAL NAMES. `job_categories.name_en` existed in the schema and in the
--    admin CRUD form but was EMPTY for all 22 rows and never selected by any
--    public query, so English visitors saw Indonesian category names. Meanwhile
--    `name` held ENGLISH text ("Restaurant & F&B", "Human Resources") — the two
--    fields were effectively swapped relative to their intent. This sets `name`
--    to Indonesian and populates `name_en` with the English label.
--
--    Every write is `coalesce(nullif(name_en, ''), ...)` so re-running NEVER
--    overwrites an admin's manual edit made at /admin/categories.
--
-- 2. TWELVE NEW CATEGORIES for Bali-specific gaps that were previously forced
--    into hospitality or had no home at all: villa/property maintenance,
--    housekeeping, spa & wellness, tax, legal, procurement, social media
--    content, translation, teaching, beauty, fitness/yoga and agriculture.
--
-- 3. DROP `internship` AND `remote`. Both had 0 jobs and were not categories at
--    all but duplicates of axes that already exist:
--      - "Internship" is already a job_type (job_types, sort_order 5)
--      - remote work is already the `work_mode` column
--        (check constraint: onsite | hybrid | remote)
--    The DO block below ABORTS if either ever gains job references, so this
--    cannot silently orphan a posting. `jobs.category_id` also has an FK to
--    job_categories(id), which blocks the delete independently.
--
-- Idempotent: safe to re-run; mirrors schema.sql / production-setup.sql.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Guard: refuse to delete a category that is actually in use.
-- ---------------------------------------------------------------------------
do $$
declare
  v_bad text;
begin
  select string_agg(c.slug, ', ')
    into v_bad
  from public.job_categories c
  where c.slug in ('internship', 'remote')
    and (
      exists (select 1 from public.jobs j where j.category_id = c.id)
      or exists (
        select 1 from public.jobs j
        where c.slug = any (coalesce(j.category_slugs, '{}'))
      )
    );

  if v_bad is not null then
    raise exception
      'Cannot drop category (%) — jobs still reference it. Re-tag those jobs first.',
      v_bad;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Drop the two duplicate axes.
-- ---------------------------------------------------------------------------
delete from public.job_categories where slug in ('internship', 'remote');

-- ---------------------------------------------------------------------------
-- 1. Bilingual names for the 20 surviving original categories.
-- ---------------------------------------------------------------------------
update public.job_categories set name = v.name_id, name_en = v.name_en
from (values
  ('hospitality-tourism','Perhotelan & Pariwisata','Hospitality & Tourism'),
  ('hotel-villa','Hotel & Vila','Hotel & Villa'),
  ('restaurant-fnb','Restoran & F&B','Restaurant & F&B'),
  ('retail','Ritel','Retail'),
  ('sales','Penjualan','Sales'),
  ('marketing','Pemasaran','Marketing'),
  ('administration','Administrasi','Administration'),
  ('finance-accounting','Keuangan & Akuntansi','Finance & Accounting'),
  ('human-resources','Sumber Daya Manusia','Human Resources'),
  ('it-technology','TI & Teknologi','IT & Technology'),
  ('design-creative','Desain & Kreatif','Design & Creative'),
  ('education','Pendidikan','Education'),
  ('healthcare','Kesehatan','Healthcare'),
  ('engineering','Teknik & Rekayasa','Engineering'),
  ('construction','Konstruksi','Construction'),
  ('logistics','Logistik','Logistics'),
  ('customer-service','Layanan Pelanggan','Customer Service'),
  ('security','Keamanan','Security'),
  ('driver','Pengiriman & Supir','Driving'),
  ('freelance','Lepas Bebas','Freelance')
) as v(slug, name_id, name_en)
where job_categories.slug = v.slug
  -- Only overwrite `name` while it still holds the OLD English seed value.
  -- Once an admin has customised the Indonesian name, leave it alone.
  and job_categories.name = any (array[
    'Hospitality & Tourism','Hotel & Villa','Restaurant & F&B','Retail','Sales',
    'Marketing','Administration','Finance & Accounting','Human Resources',
    'IT & Technology','Design & Creative','Education','Healthcare','Engineering',
    'Construction','Logistics','Customer Service','Security','Driver','Freelance'
  ]);

update public.job_categories set name_en = v.name_en
from (values
  ('hospitality-tourism','Hospitality & Tourism'),
  ('hotel-villa','Hotel & Villa'),
  ('restaurant-fnb','Restaurant & F&B'),
  ('retail','Retail'),
  ('sales','Sales'),
  ('marketing','Marketing'),
  ('administration','Administration'),
  ('finance-accounting','Finance & Accounting'),
  ('human-resources','Human Resources'),
  ('it-technology','IT & Technology'),
  ('design-creative','Design & Creative'),
  ('education','Education'),
  ('healthcare','Healthcare'),
  ('engineering','Engineering'),
  ('construction','Construction'),
  ('logistics','Logistics'),
  ('customer-service','Customer Service'),
  ('security','Security'),
  ('driver','Driving'),
  ('freelance','Freelance')
) as v(slug, name_en)
where job_categories.slug = v.slug
  and coalesce(nullif(job_categories.name_en, ''), '') = '';

-- ---------------------------------------------------------------------------
-- 2. Twelve new categories (sort_order 21-32).
-- ---------------------------------------------------------------------------
insert into public.job_categories (slug, name, name_en, icon, sort_order) values
  ('property-maintenance','Properti & Pemeliharaan','Property & Maintenance','Home',21),
  ('housekeeping','Housekeeping','Housekeeping','Sparkles',22),
  ('spa-wellness','Spa & Wellness','Spa & Wellness','Flower2',23),
  ('accounting-tax','Akuntansi & Perpajakan','Accounting & Tax','Receipt',24),
  ('legal-compliance','Hukum & Kepatuhan','Legal & Compliance','Scale',25),
  ('procurement','Pengadaan','Procurement','ShoppingCart',26),
  ('content-social-media','Konten & Media Sosial','Content & Social Media','Camera',27),
  ('translation','Penerjemahan','Translation','Languages',28),
  ('teaching','Mengajar','Teaching','BookOpen',29),
  ('beauty-wellness','Kecantikan','Beauty','Scissors',30),
  ('fitness-yoga','Fitness & Yoga','Fitness & Yoga','Dumbbell',31),
  ('agriculture','Pertanian','Agriculture','Sprout',32)
on conflict (slug) do nothing;

-- Fill name_en for any of the 12 that already existed without one.
update public.job_categories set name_en = v.name_en
from (values
  ('property-maintenance','Property & Maintenance'),
  ('housekeeping','Housekeeping'),
  ('spa-wellness','Spa & Wellness'),
  ('accounting-tax','Accounting & Tax'),
  ('legal-compliance','Legal & Compliance'),
  ('procurement','Procurement'),
  ('content-social-media','Content & Social Media'),
  ('translation','Translation'),
  ('teaching','Teaching'),
  ('beauty-wellness','Beauty'),
  ('fitness-yoga','Fitness & Yoga'),
  ('agriculture','Agriculture')
) as v(slug, name_en)
where job_categories.slug = v.slug
  and coalesce(nullif(job_categories.name_en, ''), '') = '';
