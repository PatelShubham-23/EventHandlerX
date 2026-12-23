/*
# Re-assert least-privilege column grants on profiles

1. Purpose
   A default database grant (role-level ALL on all tables) was overriding the intended
   column-level privileges on public.profiles. Re-assert explicit column-restricted grants
   so students can only:
   - SELECT their own row (RLS-scoped),
   - INSERT (id, full_name, enrollment_no, admission_year, department) — signup fields,
   - UPDATE (mobile_number, year_of_study) — editable details only.
   Protected fields (email via auth, enrollment_no, admission_year, department,
   enrollment_flag, is_active) stay out of students' hands; the protect_profile_fields
   trigger backstops this too.

2. Changes
   - REVOKE table-level privileges from anon and authenticated on public.profiles.
   - GRANT explicit minimal column sets to authenticated.
   - anon gets nothing (no anonymous profile access).
   - service_role keeps full access for admin tooling.
*/

REVOKE ALL ON public.profiles FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT (id, full_name, enrollment_no, admission_year, department) ON public.profiles TO authenticated;
GRANT UPDATE (mobile_number, year_of_study) ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO service_role;
