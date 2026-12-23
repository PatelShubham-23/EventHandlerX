/*
# Switch to @ldce.ac.in emails with serial-number matching

1. Purpose
   The college email domain changes from ld.ac.in to ldce.ac.in and the email
   format is now strictly: <YY><dept letters><first 3 letters of name><3-digit serial>
   e.g. 24itabc001@ldce.ac.in. The 3-digit serial in the email must match the last
   3 digits of the enrollment number (24itabc001 <-> 240280116001). A mismatch
   blocks sign-up with an error.

2. Server-side enforcement (functions updated, triggers unchanged)
   - public.validate_college_email(): now accepts only domain exactly ldce.ac.in
     (case-insensitive local part handled by callers lowering the email).
   - public.handle_new_user(): additionally validates the local part pattern
     ^[0-9]{2}[a-z]{2}[a-z]{3}[0-9]{3}$ and that the email serial equals the
     enrollment serial (last 3 digits); otherwise the sign-up is rejected.
     Admission year and department continue to be derived from the enrollment number.
   - public.compute_enrollment_review(): local-part regex updated to the new format;
     the soft flags stay the same:
     * 'admission_year_mismatch' - email year differs from enrollment year
     * 'email_department_mismatch' - email letters are "it" but enrollment
       department code is not 16
     * 'program_code_not_regular_be' - unchanged

3. Notes
   - No schema changes; functions are CREATE OR REPLACE (idempotent).
   - Email verification gating is unchanged.
*/

CREATE OR REPLACE FUNCTION public.validate_college_email(p_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_email IS NOT NULL
     AND position('@' IN p_email) > 1
     AND split_part(p_email, '@', 2) = 'ldce.ac.in';
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enr   text;
  v_local text;
  v_year  int;
  v_dept  text;
BEGIN
  IF NOT public.validate_college_email(NEW.email) THEN
    RAISE EXCEPTION 'Only @ldce.ac.in college email addresses are allowed';
  END IF;

  v_local := lower(split_part(NEW.email, '@', 1));

  IF v_local !~ '^[0-9]{2}[a-z]{2}[a-z]{3}[0-9]{3}$' THEN
    RAISE EXCEPTION 'Invalid college email format. Use e.g. 24itabc001@ldce.ac.in';
  END IF;

  v_enr := COALESCE(NEW.raw_user_meta_data->>'enrollment_no', '');

  IF v_enr !~ '^[0-9]{2}028[0-9]{2}(02|03|05|06|07|09|11|13|16|17|19|26|29|41)[0-9]{3}$' THEN
    RAISE EXCEPTION 'Invalid enrollment number. Use the 12-digit format, e.g. 240280116001';
  END IF;

  IF substring(v_local FROM 8 FOR 3) <> substring(v_enr FROM 10 FOR 3) THEN
    RAISE EXCEPTION 'The number in your email must match the last 3 digits of your enrollment number';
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

  IF v_email_local ~ '^[0-9]{2}[a-z]{2}[a-z]{3}[0-9]{3}$' THEN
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
