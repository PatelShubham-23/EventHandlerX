/*
# Registration lifecycle: statuses, cancel and re-register (server-enforced)

1. Purpose
   Students get a "My Campus" view of their registrations with statuses
   (Confirmed / Cancelled / Completed via event start time). Cancelling is
   allowed only before the event starts and is enforced on the server.
   Cancelling marks the registration Cancelled (never deletes it), and the
   student can register again for the same event afterwards without creating
   a duplicate record (the existing row is re-activated).

2. Modified Table: public.event_registrations
   - status (text, not null, default 'confirmed') - 'confirmed' or 'cancelled'
   - cancelled_at (timestamptz, nullable) - when the student cancelled
   - CHECK constraint status_in_event_registrations.

3. New Table: public.events
   - id (text, primary key) - matches the app's sample event ids
   - starts_at (timestamptz, not null) - event start time (IST), used by the
     server to decide whether cancelling / registering is still allowed.
   Seeded with the 6 sample events. RLS: authenticated can read; no writes for
   students (admin-only via service_role).

4. New Functions (security definer, locked search_path, EXECUTE for authenticated only)
   - public.register_for_event(p_event_id, p_mobile, p_year_of_study):
     * verifies the caller is a logged-in, email-verified student (profiles.is_active)
     * verifies the event exists and has not started
     * validates mobile (10 digits) and year (1-10)
     * if no row exists for (event, student): inserts a confirmed registration
     * if a cancelled row exists: re-activates it with the new details
       (no duplicate record; the unique constraint stays intact)
     * if already confirmed: raises a friendly error
   - public.cancel_registration(p_registration_id):
     * verifies the registration belongs to the caller
     * rejects if the event has already started or it is already cancelled
     * sets status='cancelled', cancelled_at=now() (never deletes)

5. Security
   - Students still have NO direct UPDATE/DELETE on event_registrations;
     status changes happen only through the two functions above.
   - events table: SELECT for authenticated only.
   - Functions: EXECUTE revoked from PUBLIC/anon, granted to authenticated.

6. Notes
   - Purely additive; idempotent (IF NOT EXISTS / DROP policy first, seeds use ON CONFLICT DO NOTHING).
*/

ALTER TABLE public.event_registrations
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'confirmed';
ALTER TABLE public.event_registrations
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'status_in_event_registrations'
  ) THEN
    ALTER TABLE public.event_registrations
      ADD CONSTRAINT status_in_event_registrations
      CHECK (status IN ('confirmed', 'cancelled'));
  END IF;
END $$;

-- ============ events (server-side start times for the sample events) ============
CREATE TABLE IF NOT EXISTS public.events (
  id text PRIMARY KEY,
  starts_at timestamptz NOT NULL
);

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students can view event times" ON public.events;
CREATE POLICY "Students can view event times"
ON public.events FOR SELECT
TO authenticated
USING (true);

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON public.events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO service_role;

INSERT INTO public.events (id, starts_at) VALUES
  ('hackx-2027',              '2027-01-15 09:00:00+05:30'),
  ('rhythm-night',            '2027-01-23 18:30:00+05:30'),
  ('robowars-arena',          '2027-02-06 10:00:00+05:30'),
  ('inter-college-basketball','2027-02-14 08:00:00+05:30'),
  ('palette-workshop',        '2027-02-17 14:00:00+05:30'),
  ('summit-x',                '2027-02-26 09:30:00+05:30')
ON CONFLICT (id) DO NOTHING;

-- ============ register (insert or re-activate after cancel) ============
CREATE OR REPLACE FUNCTION public.register_for_event(
  p_event_id text,
  p_mobile text,
  p_year_of_study int
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user    uuid := auth.uid();
  v_active  boolean;
  v_starts  timestamptz;
  v_reg_id  uuid;
  v_status  text;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Please log in to register';
  END IF;

  SELECT is_active INTO v_active FROM profiles WHERE id = v_user;
  IF v_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Please verify your college email before registering';
  END IF;

  IF p_mobile !~ '^[0-9]{10}$' THEN
    RAISE EXCEPTION 'Please enter a valid 10-digit mobile number';
  END IF;
  IF p_year_of_study < 1 OR p_year_of_study > 10 THEN
    RAISE EXCEPTION 'Year of study must be between 1 and 10';
  END IF;

  SELECT starts_at INTO v_starts FROM events WHERE id = p_event_id;
  IF v_starts IS NULL THEN
    RAISE EXCEPTION 'Event not found';
  END IF;
  IF v_starts <= now() THEN
    RAISE EXCEPTION 'Registration is closed — this event has already started';
  END IF;

  SELECT id, status INTO v_reg_id, v_status
  FROM event_registrations
  WHERE event_id = p_event_id AND user_id = v_user
  FOR UPDATE;

  IF v_reg_id IS NOT NULL THEN
    IF v_status = 'confirmed' THEN
      RAISE EXCEPTION 'You are already registered for this event';
    END IF;
    UPDATE event_registrations
       SET status = 'confirmed',
           cancelled_at = NULL,
           mobile_number = p_mobile,
           year_of_study = p_year_of_study
     WHERE id = v_reg_id;
  ELSE
    INSERT INTO event_registrations (event_id, user_id, mobile_number, year_of_study)
    VALUES (p_event_id, v_user, p_mobile, p_year_of_study);
  END IF;
END;
$$;

-- ============ cancel (only before the event starts; never deletes) ============
CREATE OR REPLACE FUNCTION public.cancel_registration(p_registration_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user   uuid := auth.uid();
  v_status text;
  v_starts timestamptz;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Please log in first';
  END IF;

  SELECT r.status, e.starts_at INTO v_status, v_starts
  FROM event_registrations r
  JOIN events e ON e.id = r.event_id
  WHERE r.id = p_registration_id AND r.user_id = v_user;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Registration not found';
  END IF;
  IF v_status = 'cancelled' THEN
    RAISE EXCEPTION 'This registration is already cancelled';
  END IF;
  IF v_starts <= now() THEN
    RAISE EXCEPTION 'This event has already started, so the registration can no longer be cancelled';
  END IF;

  UPDATE event_registrations
     SET status = 'cancelled',
         cancelled_at = now()
   WHERE id = p_registration_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.register_for_event(text, text, int) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_registration(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_for_event(text, text, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_registration(uuid) TO authenticated;
