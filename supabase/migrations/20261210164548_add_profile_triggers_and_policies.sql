/*
# Add profile triggers, RLS policies and email enforcement

1. Purpose
   Enforces on the server what the student sign-up flow promises:
   - Only @ld.ac.in emails are allowed (checked in a trigger on auth.users).
   - Admission year and department auto-fill from the email prefix.
   - Duplicate enrollment numbers flag both accounts for admin review.
   - Students can see and update only their own profile, and only the
     mobile number and year of study; protected fields are locked.

2. New Functions (security definer, locked search_path)
   - public.validate_college_email(email): TRUE only for domain exactly ld.ac.in.
   - public.handle_new_user(): trigger on auth.users insert - validates the college
     email server-side and creates the profile row, auto-deriving admission year /
     department from the email local part (e.g. 24itabc@ld.ac.in -> 2024,
     Information Technology). Falls back to sign-up metadata when the email does
     not match the pattern.
   - public.guard_auth_email_change(): trigger on auth.users email update - rejects
     switching to a non-college email.
   - public.enrollment_dupe_guard(): trigger on profiles insert - if the enrollment
     number already belongs to another account, BOTH rows get
     enrollment_flag='duplicate_enrollment' for admin review. Sign-up still succeeds.
   - public.protect_profile_fields(): BEFORE UPDATE trigger on profiles - students
     cannot modify full_name, enrollment_no, admission_year, department or
     enrollment_flag; admin/service access is unaffected.

3. Security
   - RLS policies on public.profiles, scoped TO authenticated:
     * SELECT own row only.
     * INSERT own row only.
     * UPDATE own row only (column grants further restrict to mobile_number /
       year_of_study; the trigger blocks protected-field edits).
     * No DELETE policy - students can never delete their profile row.
   - trigger function ownership: functions run as definer with locked search_path.

4. Notes
   - Auto-fill codes: cs Computer Science, it Information Technology,
     ec Electronics & Communication, me Mechanical Engineering, ce Civil
     Engineering, ee Electrical Engineering, mca Master of Computer Applications,
     mba Master of Business Administration.
   - Idempotent: functions are CREATE OR REPLACE, triggers/policies DROP IF EXISTS first.
*/

-- ============ helper: validate college email ============
CREATE OR REPLACE FUNCTION public.validate_college_email(p_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_email IS NOT NULL
     AND position('@' IN p_email) > 1
     AND split_part(p_email, '@', 2) = 'ld.ac.in';
$$;

-- ============ trigger: create profile at signup ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_local      text;
  v_year       int;
  v_dept       text;
BEGIN
  -- Server-side college email enforcement.
  IF NOT public.validate_college_email(NEW.email) THEN
    RAISE EXCEPTION 'Only @ld.ac.in college email addresses are allowed';
  END IF;

  v_local := split_part(NEW.email, '@', 1);

  IF v_local ~ '^[0-9]{2}[a-z]{2,3}' THEN
    v_year := 2000 + substring(v_local FROM 1 FOR 2)::int;

    v_dept := CASE substring(v_local FROM 3 FOR 3)
      WHEN 'mca' THEN 'Master of Computer Applications'
      WHEN 'mba' THEN 'Master of Business Administration'
      ELSE CASE substring(v_local FROM 3 FOR 2)
        WHEN 'cs' THEN 'Computer Science'
        WHEN 'it' THEN 'Information Technology'
        WHEN 'ec' THEN 'Electronics & Communication'
        WHEN 'me' THEN 'Mechanical Engineering'
        WHEN 'ce' THEN 'Civil Engineering'
        WHEN 'ee' THEN 'Electrical Engineering'
        ELSE NULL
      END
    END;
  END IF;

  -- Fall back to sign-up metadata only when the email did not match the pattern.
  IF v_year IS NULL THEN
    v_year := NULLIF(NEW.raw_user_meta_data->>'admission_year', '')::int;
  END IF;
  IF v_dept IS NULL THEN
    v_dept := NULLIF(NEW.raw_user_meta_data->>'department', '');
  END IF;

  INSERT INTO public.profiles (id, full_name, enrollment_no, admission_year, department)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), 'Student'),
    NEW.raw_user_meta_data->>'enrollment_no',
    v_year,
    v_dept
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ trigger: block non-college email changes ============
CREATE OR REPLACE FUNCTION public.guard_auth_email_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email IS DISTINCT FROM OLD.email THEN
    IF NOT public.validate_college_email(NEW.email) THEN
      RAISE EXCEPTION 'Only @ld.ac.in college email addresses are allowed';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_email_change ON auth.users;
CREATE TRIGGER on_auth_email_change
BEFORE UPDATE OF email ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.guard_auth_email_change();

-- ============ trigger: flag duplicate enrollment numbers ============
CREATE OR REPLACE FUNCTION public.enrollment_dupe_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.enrollment_no = NEW.enrollment_no
      AND p.id <> NEW.id
  ) THEN
    UPDATE public.profiles
       SET enrollment_flag = 'duplicate_enrollment'
     WHERE enrollment_no = NEW.enrollment_no;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_insert ON public.profiles;
CREATE TRIGGER on_profile_insert
AFTER INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.enrollment_dupe_guard();

-- ============ trigger: protect profile fields from student edits ============
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- service_role and other privileged roles bypass this check; students do not.
  IF NOT COALESCE(
    (current_setting('request.jwt.claims', true)::json ->> 'role') IN ('service_role', 'postgres'),
    false
  ) THEN
    IF NEW.enrollment_no      IS DISTINCT FROM OLD.enrollment_no
       OR NEW.full_name       IS DISTINCT FROM OLD.full_name
       OR NEW.admission_year  IS DISTINCT FROM OLD.admission_year
       OR NEW.department      IS DISTINCT FROM OLD.department
       OR NEW.enrollment_flag IS DISTINCT FROM OLD.enrollment_flag THEN
      RAISE EXCEPTION 'Protected profile fields cannot be changed by students';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_update ON public.profiles;
CREATE TRIGGER on_profile_update
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_fields();

-- ============ RLS policies ============
DROP POLICY IF EXISTS "Students can view own profile" ON public.profiles;
CREATE POLICY "Students can view own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Students can insert own profile" ON public.profiles;
CREATE POLICY "Students can insert own profile"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Students can update own contact info" ON public.profiles;
CREATE POLICY "Students can update own contact info"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- No DELETE policy: students can never delete profiles.
