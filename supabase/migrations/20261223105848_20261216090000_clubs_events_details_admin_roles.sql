/*
# Clubs, full event details in the database, and admin roles

1. New Tables
- `clubs` — organizing clubs (id uuid, name unique, description, category, created_at).
  Seeded with the six existing clubs: Coding Club, Music Club, Robotics Club,
  Sports Club, Fine Arts Club, Literature & Debate Club.

2. Modified Tables
- `events` — extended from (id, starts_at) to hold everything the app displays:
  name, image_url, description, ends_at, venue, club_id (FK to clubs) and a
  status column ('scheduled' or 'cancelled'). The six existing event rows are
  updated in place with their current details; nothing is deleted.
- `profiles` — new `role` column, 'student' by default, CHECK limited to
  ('student','admin'). It is deliberately NOT granted to any client role and is
  added to the profile-protection trigger, so no page or request can ever
  change a role — only a manual update in the database can.

3. New Functions
- `is_admin()` — SECURITY DEFINER, stable; true when the caller's profile row
  has role 'admin'. Executable only by authenticated users.

4. Security changes
- RLS enabled on `clubs`.
- `events` policies replaced: everyone (anon + authenticated) may READ events
  and clubs; only admins may INSERT / UPDATE / DELETE events. DELETE is
  additionally blocked when the event still has confirmed registrations, so an
  event with registrants can never be silently removed — the admin must mark
  it 'cancelled' instead (allowed via UPDATE).
- Grants: SELECT on clubs (anon, authenticated); SELECT + INSERT + UPDATE +
  DELETE on events for authenticated (row-level policies decide which of those
  actually apply); service_role keeps full access.
- `protect_profile_fields` trigger now also blocks role changes from client
  requests.

5. Important notes
- Registration lookups keep using the same event ids, so existing
  registrations stay valid.
- Idempotent: columns are added with IF NOT EXISTS, policies dropped first,
  club seeds use ON CONFLICT DO NOTHING.
*/

-- ---------------------------------------------------------------- clubs
CREATE TABLE IF NOT EXISTS public.clubs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  category text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;

INSERT INTO public.clubs (name, description, category) VALUES
  ('Coding Club', 'Weekly coding jams, hackathons, and open-source projects for students who love to build software.', 'Technical'),
  ('Music Club', 'Campus band, open-mic nights, and the annual Rhythm Night for musicians and singers.', 'Cultural'),
  ('Robotics Club', 'Builds robots for national competitions and runs hands-on workshops in electronics and control.', 'Technical'),
  ('Sports Club', 'Organizes inter-college tournaments, daily practice sessions, and the annual sports meet.', 'Sports'),
  ('Fine Arts Club', 'Painting, sketching, and craft workshops for beginners and experienced artists alike.', 'Arts'),
  ('Literature & Debate Club', 'Debates, quizzes, poetry readings, and the annual youth leadership conclave.', 'Literary')
ON CONFLICT (name) DO NOTHING;

-- ---------------------------------------------------------------- events columns
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS venue text,
  ADD COLUMN IF NOT EXISTS club_id uuid REFERENCES public.clubs(id),
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'scheduled';

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'events_status_check'
  ) THEN
    ALTER TABLE public.events
      ADD CONSTRAINT events_status_check CHECK (status IN ('scheduled', 'cancelled'));
  END IF;
END $$;

-- Fill in full details for the six existing events (rows referenced by stable id).
UPDATE public.events e SET
  name        = v.name,
  image_url   = v.image_url,
  description = v.description,
  ends_at     = v.ends_at::timestamptz,
  venue       = v.venue,
  club_id     = c.id,
  status      = 'scheduled'
FROM (VALUES
  ('hackx-2027', 'HackX 2027',
   'https://images.pexels.com/photos/6424590/pexels-photo-6424590.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
   'A 12-hour hackathon open to all departments. Team up in groups of 2–4 and build something that solves a real campus problem. Mentors from the industry will walk the floor all day, and the top three teams share a prize pool worth ₹30,000. Breakfast, lunch, and unlimited coffee included.',
   '2027-01-15 21:00+05:30', 'Innovation Hall, Block C', 'Coding Club'),
  ('rhythm-night', 'Rhythm Night',
   'https://images.pexels.com/photos/4218027/pexels-photo-4218027.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
   'The biggest live music night of the semester. The college band kicks things off with a set of original tracks, followed by performances from three guest indie bands. Food stalls open at 5:30 PM outside the theatre. Bring your friends — entry is free with a valid college ID.',
   '2027-01-23 22:00+05:30', 'Open Air Theatre', 'Music Club'),
  ('robowars-arena', 'RoboWars Arena',
   'https://images.pexels.com/photos/9242834/pexels-photo-9242834.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
   'Teams design and build combat robots that battle in a custom-fenced arena. 15 kg and 30 kg weight categories are open this year. Test slots and safety checks happen in the morning, elimination rounds start after lunch. Spectators are welcome; robot pits are open for viewing between rounds.',
   '2027-02-06 17:00+05:30', 'Mechanical Workshop, Block B', 'Robotics Club'),
  ('inter-college-basketball', 'Inter-College Basketball Cup',
   'https://images.pexels.com/photos/11211233/pexels-photo-11211233.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
   'Eight colleges, one day, one trophy. The tournament runs knockout format with two 20-minute halves per match. The championship final tips off at 4:30 PM, followed by the trophy presentation. The food court and merch stall stay open all day near the court entrance.',
   '2027-02-14 18:00+05:30', 'Main Basketball Court', 'Sports Club'),
  ('palette-workshop', 'Palette: A Painting Workshop',
   'https://images.pexels.com/photos/8036855/pexels-photo-8036855.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
   'A hands-on acrylic painting workshop for beginners. A guest artist will guide you step by step from blank canvas to a finished piece you take home. All materials are provided, and no prior painting experience is needed. Seats are limited to 30, so arrive a few minutes early.',
   '2027-02-17 17:00+05:30', 'Fine Arts Studio, Block A', 'Fine Arts Club'),
  ('summit-x', 'SummitX: Youth Leadership Conclave',
   'https://images.pexels.com/photos/22669860/pexels-photo-22669860.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
   'A one-day conclave with four keynote speakers, a student panel, and an open Q&A with founders and community leaders from the city. Topics include careers in tech, entrepreneurship, and leading student communities. Networking tea breaks run between sessions in the foyer.',
   '2027-02-26 16:30+05:30', 'Main Auditorium', 'Literature & Debate Club')
) AS v(id, name, image_url, description, ends_at, venue, club_name)
LEFT JOIN public.clubs c ON c.name = v.club_name
WHERE e.id = v.id;

ALTER TABLE public.events ALTER COLUMN name SET NOT NULL;
ALTER TABLE public.events ALTER COLUMN venue SET NOT NULL;
ALTER TABLE public.events ALTER COLUMN description SET NOT NULL;
ALTER TABLE public.events ALTER COLUMN club_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS events_club_id_idx ON public.events (club_id);
CREATE INDEX IF NOT EXISTS events_starts_at_idx ON public.events (starts_at);

-- ---------------------------------------------------------------- roles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'student';

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_role_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_role_check CHECK (role IN ('student', 'admin'));
  END IF;
END $$;

-- NOTE: `role` is intentionally absent from every GRANT on profiles — clients
-- can never write it. Only a manual database update can set admin.

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ---------------------------------------------------------------- events RLS
DROP POLICY IF EXISTS "Students can view event times" ON public.events;
DROP POLICY IF EXISTS "Anyone can view events" ON public.events;
DROP POLICY IF EXISTS "Admins can insert events" ON public.events;
DROP POLICY IF EXISTS "Admins can update events" ON public.events;
DROP POLICY IF EXISTS "Admins can delete events" ON public.events;

CREATE POLICY "Anyone can view events"
ON public.events FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Admins can insert events"
ON public.events FOR INSERT
TO authenticated
WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update events"
ON public.events FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- An event with confirmed registrations can never be silently deleted:
-- the admin must mark it cancelled instead (via UPDATE).
CREATE POLICY "Admins can delete events without registrations"
ON public.events FOR DELETE
TO authenticated
USING (
  public.is_admin()
  AND NOT EXISTS (
    SELECT 1 FROM public.event_registrations r
    WHERE r.event_id = public.events.id AND r.status = 'confirmed'
  )
);

-- ---------------------------------------------------------------- clubs RLS
DROP POLICY IF EXISTS "Anyone can view clubs" ON public.clubs;

CREATE POLICY "Anyone can view clubs"
ON public.clubs FOR SELECT
TO anon, authenticated
USING (true);

-- ---------------------------------------------------------------- grants
GRANT SELECT ON public.clubs TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated;
GRANT ALL ON public.clubs TO service_role;
GRANT ALL ON public.events TO service_role;

-- ---------------------------------------------------------------- registration guard
CREATE OR REPLACE FUNCTION public.register_for_event(p_event_id text, p_mobile text, p_year_of_study integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
v_user    uuid := auth.uid();
v_active  boolean;
v_starts  timestamptz;
v_status  text;
v_reg_id  uuid;
v_reg_status text;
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

SELECT starts_at, status INTO v_starts, v_status
FROM events WHERE id = p_event_id;
IF v_starts IS NULL THEN
RAISE EXCEPTION 'Event not found';
END IF;
IF v_status = 'cancelled' THEN
RAISE EXCEPTION 'This event has been cancelled — registration is closed';
END IF;
IF v_starts <= now() THEN
RAISE EXCEPTION 'Registration is closed — this event has already started';
END IF;

SELECT id, status INTO v_reg_id, v_reg_status
FROM event_registrations
WHERE event_id = p_event_id AND user_id = v_user
FOR UPDATE;

IF v_reg_id IS NOT NULL THEN
IF v_reg_status = 'confirmed' THEN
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

-- ---------------------------------------------------------------- profile trigger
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
OR NEW.role            IS DISTINCT FROM OLD.role
OR NEW.is_active       IS DISTINCT FROM OLD.is_active THEN
RAISE EXCEPTION 'Protected profile fields cannot be changed by students';
END IF;
END IF;

RETURN NEW;
END;
$$;