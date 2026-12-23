/*
# Enrollment number format, department derivation and review flags

1. Purpose
   Enrollment numbers must be exactly 12 digits in the LD College format
   YY 028 PP DD SSS, e.g. 240280116001:
   - digits 1-2: admission year (e.g. 24 -> 2024)
   - digits 3-5: institute code, must be 028
   - digits 6-7: program code (01 = regular B.E.)
   - digits 8-9: department code
   - digits 10-12: serial number
   Department, admission year and department codes:
   02 Automobile Engineering, 03 Biomedical Engineering, 05 Chemical Engineering,
   06 Civil Engineering, 07 Computer Engineering, 09 Electrical Engineering,
   11 Electronics & Communication, 13 Environmental Engineering,
   16 Information Technology, 17 Instrumentation & Control, 19 Mechanical Engineering,
   26 Rubber Technology, 29 Textile Technology, 41 Robotics and Automation.
   Other department codes are rejected (sign-up fails), as are wrong lengths,
   a non-028 institute code, or non-numeric input.

2. Review flags (soft, sign-up is never blocked by them)
   New column public.profiles.review_reasons (text[]):
   - 'program_code_not_regular_be' - digits 6-7 are not 01
   - 'admission_year_mismatch' - the email's 2-digit year differs from the
     enrollment number's year
   - 'email_department_mismatch' - the email local part starts with "it" but the
     enrollment department code is not 16
   Both this and the existing duplicate-enrollment flag are recorded for admin
   review; the account itself is created normally.

3. Changes
   - public.profiles: add review_reasons text[] NOT NULL DEFAULT '{}'.
   - New CHECK constraint profiles_enrollment_format_check enforcing the 12-digit
     format including institute 028 and a valid department code (server-side).
   - public.handle_new_user(): admission year and department are now derived from
     the enrollment number (not the email); invalid enrollment numbers are rejected.
   - New function public.compute_enrollment_review() + BEFORE INSERT trigger on
     profiles: computes review_reasons by comparing the enrollment number with
     the account's college email.
   - public.protect_profile_fields(): students also cannot edit review_reasons.
   - No destructive changes; existing behavior for duplicate-enrollment flags unchanged.
*/

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS review_reasons text[] NOT NULL DEFAULT '{}';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_enrollment_format_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_enrollment_format_check
      CHECK (enrollment_no ~ '^[0-9]{2}028[0-9]{2}(02|03|05|06|07|09|11|13|16|17|19|26|29|41)[0-9]{3}$');
  END IF;
END $$;

-- ============ signup trigger: derive year/department from enrollment ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enr   text;
  v_year  int;
  v_dept  text;
BEGIN
  IF NOT public.validate_college_email(NEW.email) THEN
    RAISE EXCEPTION 'Only @ld.ac.in college email addresses are allowed';
  END IF;

  v_enr := COALESCE(NEW.raw_user_meta_data->>'enrollment_no', '');

  IF v_enr !~ '^[0-9]{2}028[0-9]{2}(02|03|05|06|07|09|11|13|16|17|19|26|29|41)[0-9]{3}$' THEN
    RAISE EXCEPTION 'Invalid enrollment number. Use the 12-digit format, e.g. 240280116001';
  END IF;

  v_year := 2000 + substring(v_enr FROM 1 FOR 2)::int;

  v_dept := CASE substring(v_enr FROM 8 FOR 2)
    WHEN '02' THEN 'Automobile Engineering'
    WHEN '03' THEN 'Biomedical Engineering'
    WHEN '05' THEN 'Chemical Engineering'
    WHEN '06' THEN 'Civil Engineering'
    WHEN '07' THEN 'Computer Engineering'
    WHEN '09' THEN 'Electrical Engineering'
    WHEN '11' THEN 'Electronics & Communication'
    WHEN '13' THEN 'Environmental Engineering'
    WHEN '16' THEN 'Information Technology'
    WHEN '17' THEN 'Instrumentation & Control'
    WHEN '19' THEN 'Mechanical Engineering'
    WHEN '26' THEN 'Rubber Technology'
    WHEN '29' THEN 'Textile Technology'
    WHEN '41' THEN 'Robotics and Automation'
    ELSE NULL
  END;

  INSERT INTO public.profiles (id, full_name, enrollment_no, admission_year, department, is_active)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), 'Student'),
    v_enr,
    v_year,
    v_dept,
    NEW.email_confirmed_at IS NOT NULL
  );

  RETURN NEW;
END;
$$;

-- ============ review computation (soft flags for admin) ============
CREATE OR REPLACE FUNCTION public.compute_enrollment_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email       text;
  v_email_local text;
  v_email_year  int;
  v_enr_year    int;
  v_reasons     text[] := '{}';
BEGIN
  v_enr_year := 2000 + substring(NEW.enrollment_no FROM 1 FOR 2)::int;

  IF substring(NEW.enrollment_no FROM 6 FOR 2) <> '01' THEN
    v_reasons := v_reasons || 'program_code_not_regular_be';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = NEW.id;
  v_email_local := lower(split_part(COALESCE(v_email, ''), '@', 1));

  IF v_email_local ~ '^[0-9]{2}[a-z]{2,3}' THEN
    v_email_year := 2000 + substring(v_email_local FROM 1 FOR 2)::int;
    IF v_email_year <> v_enr_year THEN
      v_reasons := v_reasons || 'admission_year_mismatch';
    END IF;
    IF substring(v_email_local FROM 3 FOR 2) = 'it'
       AND substring(NEW.enrollment_no FROM 8 FOR 2) <> '16' THEN
      v_reasons := v_reasons || 'email_department_mismatch';
    END IF;
  END IF;

  NEW.review_reasons := v_reasons;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_review_compute ON public.profiles;
CREATE TRIGGER on_profile_review_compute
BEFORE INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.compute_enrollment_review();

-- ============ students cannot edit review reasons ============
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT COALESCE(
    (current_setting('request.jwt.claims', true)::json ->> 'role') IN ('service_role', 'postgres'),
    false
  ) THEN
    IF NEW.enrollment_no      IS DISTINCT FROM OLD.enrollment_no
       OR NEW.full_name       IS DISTINCT FROM OLD.full_name
       OR NEW.admission_year  IS DISTINCT FROM OLD.admission_year
       OR NEW.department      IS DISTINCT FROM OLD.department
       OR NEW.enrollment_flag IS DISTINCT FROM OLD.enrollment_flag
       OR NEW.review_reasons  IS DISTINCT FROM OLD.review_reasons
       OR NEW.is_active       IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Protected profile fields cannot be changed by students';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
