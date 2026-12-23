/*
# Add student profiles table

1. Purpose
   EventHandlerX is adding student accounts. Students sign up with their college
   email (@ld.ac.in only), enrollment number, full name and password.

2. New Table: public.profiles
   - id (uuid, primary key) - matches auth.users.id
   - full_name (text, not null) - student's full name
   - enrollment_no (text, not null) - enrollment number (locked after signup)
   - admission_year (int, nullable) - parsed from the email prefix (e.g. "24" -> 2024), or entered manually
   - department (text, nullable) - parsed from the email prefix (e.g. "it" -> "Information Technology"), or entered manually
   - mobile_number (text, nullable) - editable by the student
   - year_of_study (int, nullable) - current year of study, editable by the student
   - enrollment_flag (text, not null, default 'none') - 'none' or 'duplicate_enrollment';
     set by the database when two accounts share an enrollment number, for admin review.
   - created_at / updated_at (timestamptz)

3. Security
   - RLS enabled; no policies yet (added in the next migration together with the triggers).
   - Grants: authenticated can SELECT and INSERT/UPDATE only the permitted columns.
*/

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  enrollment_no text NOT NULL,
  admission_year int,
  department text,
  mobile_number text,
  year_of_study int,
  enrollment_flag text NOT NULL DEFAULT 'none'
      CHECK (enrollment_flag IN ('none', 'duplicate_enrollment')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_enrollment_no ON public.profiles (enrollment_no);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated, anon;
GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT (id, full_name, enrollment_no, admission_year, department) ON public.profiles TO authenticated;
GRANT UPDATE (mobile_number, year_of_study) ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO service_role;
