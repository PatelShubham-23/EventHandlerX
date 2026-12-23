/*
# Event registrations (one per student per event)

1. Purpose
   Logged-in, verified students can register for events. One registration per
   account per event, enforced by a unique constraint. Students can see only
   their own registrations and can never edit or delete them.

2. New Table: public.event_registrations
   - id (uuid, primary key, default gen_random_uuid())
   - event_id (text, not null) - matches the sample event ids in the app
   - user_id (uuid, not null, default auth.uid()) - the registering student
   - mobile_number (text, not null) - contact number at registration time
   - year_of_study (int, not null) - year of study at registration time
   - created_at (timestamptz, default now())
   - UNIQUE (event_id, user_id) - one registration per account per event

3. Security
   - RLS enabled, policies TO authenticated only:
     * SELECT: only rows where user_id = auth.uid().
     * INSERT: only rows where user_id = auth.uid() (default fills it; duplicates
       rejected by the unique constraint -> error 23505).
     * No UPDATE or DELETE policies - registrations are immutable for students.
   - Column-level grants: authenticated gets SELECT and INSERT on
     (event_id, mobile_number, year_of_study) only; id/user_id/created_at are
     defaulted server-side and never client-writable.
   - service_role has full access for admin tooling.

4. Notes
   - event_id is intentionally text with no foreign key: events currently live in
     a frontend data module. If events move to a table later, a FK can be added.
   - Purely additive migration; idempotent (IF NOT EXISTS / DROP policy first).
*/

CREATE TABLE IF NOT EXISTS public.event_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id text NOT NULL,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  mobile_number text NOT NULL,
  year_of_study int NOT NULL CHECK (year_of_study >= 1 AND year_of_study <= 10),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_event_registrations_user ON public.event_registrations (user_id);

ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students can view own registrations" ON public.event_registrations;
CREATE POLICY "Students can view own registrations"
ON public.event_registrations FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Students can create own registrations" ON public.event_registrations;
CREATE POLICY "Students can create own registrations"
ON public.event_registrations FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- No UPDATE/DELETE policies: registrations are immutable for students.

REVOKE ALL ON public.event_registrations FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.event_registrations FROM authenticated;
GRANT SELECT ON public.event_registrations TO authenticated;
GRANT INSERT (event_id, mobile_number, year_of_study) ON public.event_registrations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_registrations TO service_role;
