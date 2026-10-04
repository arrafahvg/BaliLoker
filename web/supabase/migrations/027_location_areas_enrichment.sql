-- ===========================================================================
-- 027 — Enrich the Bali location taxonomy (spec §19)
-- ===========================================================================
-- The nine regencies shipped with a very thin sub-area list (Badung had 10,
-- Tabanan only 2), so employers posting for e.g. Benoa, Bukit, Kedewatan or
-- Nusa Ceningan had no matching option in the cascading select and the job
-- could only be tagged at regency level.
--
-- This migration is a MERGE, not a replace: every existing area is kept and the
-- new ones appended. Two reasons:
--   1. `job_validation.ts` rejects a submission whose `area` is not in the
--      regency's `areas` (AREA_INVALID) — dropping an area would orphan live
--      job rows and block re-submission from the manage dashboard.
--   2. Admins edit these lists by hand at /admin/locations; their additions
--      are data, not seed, and must survive a migration run.
--
-- Idempotent: re-running only appends areas that are still missing.
-- ===========================================================================

-- Append the missing areas to each regency, preserving the original order and
-- the order of any areas an admin added later.
with seed (slug, areas) as (
  values
    ('badung',      array['Canggu','Seminyak','Kuta','Kuta Utara','Legian','Jimbaran','Nusa Dua','Uluwatu','Kerobokan','Berawa','Pecatu','Benoa','Bukit','Umalas','Dalem','Tumbak Bayuh','Mengwi']),
    ('denpasar',    array['Sanur','Renon','Kuta','Sumerta','Denpasar Barat','Denpasar Timur','Denpasar Selatan','Denpasar Utara','Pemecut','Ketewel']),
    ('gianyar',     array['Ubud','Sukawati','Tegallalang','Payangan','Tampaksiring','Tenganan','Batuan','Blahbatuh','Kedewatan']),
    ('tabanan',     array['Tanah Lot','Soka','Jatiluwih','Sayan','Selat','Perancak']),
    ('buleleng',    array['Singaraja','Lovina','Seririt','Pemuteran','Tejakula','Sawan','Gitgit']),
    ('bangli',      array['Kintamani','Bedugul','Bangli','Sukawana']),
    ('jembrana',    array['Negara','Medewi','Loloat','Pengambengan','Gilimanuk','Banyuwedang']),
    ('karangasem',  array['Amed','Candidasa','Padangbai','Mangkun','Tulamben','Seraya']),
    ('klungkung',   array['Nusa Penida','Nusa Lembongan','Nusa Ceningan','Klungkung','Kusamba','Gelgel','Tangkas'])
)
update public.job_locations as l
set areas = merged.areas
from (
  select
    l2.slug,
    -- existing areas first (in order), then any seed area not already present
    coalesce(
      (
        select array_agg(a order by first_seen)
        from (
          select
            a,
            min(ord) as first_seen
          from (
            select unnest(l2.areas) as a, generate_series(1, coalesce(array_length(l2.areas, 1), 0)) as ord
            union all
            select unnest(s2.areas) as a, generate_series(1, coalesce(array_length(s2.areas, 1), 0)) + 10000 as ord
          ) all_areas
          group by a
        ) deduped
      ),
      '{}'
    ) as areas
  from public.job_locations l2
  join seed s2 on s2.slug = l2.slug
) as merged
where l.slug = merged.slug
  and l.areas is distinct from merged.areas;
