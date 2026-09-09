-- ==============================================================================
-- BaliKerja — create the app-level admin row (superadmin) for a project
-- ------------------------------------------------------------------------------
-- HOW TO USE (after the project's schema + seed are loaded):
--   1) In Supabase dashboard: Authentication > Users > Add user, enter your admin
--      email + password. This creates the auth.users row (credentials/session).
--   2) Copy that user's UUID and replace '<ADMIN_AUTH_USER_UUID>' below
--      (and optionally set the correct email / full_name / role).
--   3) Paste this file into the Supabase SQL Editor and run it.
--
-- Login requires BOTH the auth user AND a row here: getAdmin() reads the
-- authenticated user, then requires an active `admins` row (§45).
--
-- Roles: SUPER_ADMIN | ADMIN | MODERATOR | FINANCE
--   SUPER_ADMIN and ADMIN carry the "jobs" capability (can use /admin/jobs/new).
-- Idempotent: safe to re-run.
-- ==============================================================================

insert into public.admins (id, email, full_name, role, is_active)
values (
  '<ADMIN_AUTH_USER_UUID>',          -- auth.users id (from Authentication > Users)
  '<admin@example.com>',
  'Your Name',
  'SUPER_ADMIN',
  true
)
on conflict (id) do update
  set email = excluded.email,
      role  = excluded.role,
      is_active = true;

-- Verify:
select id, email, full_name, role, is_active
from public.admins;