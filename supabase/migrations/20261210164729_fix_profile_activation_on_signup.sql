/*
# Make profile activation robust to email-confirmation settings

1. Purpose
   handle_new_user created profiles with is_active = false always. If the Supabase
   project has email confirmation disabled, email_confirmed_at is already set at
   signup and the confirmation trigger never fires, leaving accounts locked forever.
   Fix: derive is_active at signup from email_confirmed_at, keeping the update
   trigger for the confirmation-required flow.

2. Changes
   - public.handle_new_user(): sets is_active = (NEW.email_confirmed_at IS NOT NULL).
   - No other changes; policies and column grants unchanged.
*/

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

  IF v_year IS NULL THEN
    v_year := NULLIF(NEW.raw_user_meta_data->>'admission_year', '')::int;
  END IF;
  IF v_dept IS NULL THEN
    v_dept := NULLIF(NEW.raw_user_meta_data->>'department', '');
  END IF;

  INSERT INTO public.profiles (id, full_name, enrollment_no, admission_year, department, is_active)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), 'Student'),
    NEW.raw_user_meta_data->>'enrollment_no',
    v_year,
    v_dept,
    NEW.email_confirmed_at IS NOT NULL
  );

  RETURN NEW;
END;
$$;
