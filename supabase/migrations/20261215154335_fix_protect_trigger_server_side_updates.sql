/*
# Fix: server-side profile updates were wrongly blocked by protection trigger

1. Root cause (found by reproducing sign-up against the database)
   The protect_profile_fields() trigger decided "is this a student?" by checking
   the request.jwt.claims setting. It allowed the change only when the claims
   named service_role/postgres. But updates performed internally by the auth
   service (confirming an email, re-activating a cancelled registration, the
   duplicate-enrollment flagger) run WITHOUT any JWT claims. For those, the
   check evaluated to "treat as student" and raised
   'Protected profile fields cannot be changed by students'.
   That crashed the email-confirmation update (GoTrue surfaces this as
   "Database error updating user"), breaking sign-up completion and retries of
   still-unverified emails.

2. Fix
   protect_profile_fields() now blocks protected-field changes ONLY for real
   client requests: those carry request.jwt.claims with role anon/authenticated
   (the Data API always sets this). Server-side contexts have no claims setting
   and pass through - exactly as intended.
   Security is NOT weakened: students still cannot change protected fields
   (both by this trigger and by column-level grants, which never included them),
   and the trigger still guards every client-requested update.

3. No data changes; single function replaced (idempotent).
*/

CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_claims text;
  v_role   text;
BEGIN
  v_claims := current_setting('request.jwt.claims', true);

  -- No JWT claims => server-side context (auth service confirming an email,
  -- duplicate-flag trigger, activation trigger). Allowed; column grants still
  -- prevent students from touching these columns directly.
  IF v_claims IS NULL THEN
    RETURN NEW;
  END IF;

  v_role := COALESCE(v_claims::json ->> 'role', '');

  -- Real client requests: students may only change mobile_number / year_of_study.
  IF v_role IN ('anon', 'authenticated') THEN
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
