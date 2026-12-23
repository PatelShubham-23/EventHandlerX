/*
# Gate profiles behind email verification

1. Purpose
   The user requires email verification before an account becomes active.
   Adds an is_active flag to profiles that only flips to true when Supabase
   confirms the student's email address. Database rules make unverified
   accounts unable to read or update their profile, so the app can rely on
   the server (not the UI) to enforce activation.

2. Modified Table: public.profiles
   - is_active (boolean, not null, default false) - true only after email confirmation.

3. New trigger
   - on_auth_email_confirmed: AFTER UPDATE OF email_confirmed_at ON auth.users -
     when the email becomes confirmed, sets profiles.is_active = true for that user.

4. Security changes
   - SELECT policy now requires is_active: students see their profile only after
     verifying their email.
   - UPDATE policy now requires is_active: unverified students cannot edit anything.
   - protect_profile_fields() trigger now also blocks students from flipping
     is_active themselves; only the email-confirmation trigger (privileged) can.

5. Notes
   - Profile row is still created at sign-up (capturing name/enrollment number),
     but stays invisible to the student until the email is confirmed.
   - Idempotent: IF EXISTS / DROP first, then recreate.
*/

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT false;

-- ============ trigger: activate profile when email confirmed ============
CREATE OR REPLACE FUNCTION public.activate_profile_on_email_confirm()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND OLD.email_confirmed_at IS NULL THEN
    UPDATE public.profiles
       SET is_active = true,
           updated_at = now()
     WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_email_confirmed ON auth.users;
CREATE TRIGGER on_auth_email_confirmed
AFTER UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.activate_profile_on_email_confirm();

-- ============ protect is_active from student edits ============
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
       OR NEW.is_active       IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Protected profile fields cannot be changed by students';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ============ policies now require verified (active) accounts ============
DROP POLICY IF EXISTS "Students can view own profile" ON public.profiles;
CREATE POLICY "Students can view own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id AND is_active);

DROP POLICY IF EXISTS "Students can insert own profile" ON public.profiles;
CREATE POLICY "Students can insert own profile"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Students can update own contact info" ON public.profiles;
CREATE POLICY "Students can update own contact info"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id AND is_active)
WITH CHECK (auth.uid() = id AND is_active);
