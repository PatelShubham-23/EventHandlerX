# Project memory

## Product intent & audience

- EventHandlerX: mobile-first college events website for students; home page (upcoming events with search/filter) + per-event details pages, sample data (6 events, "HackX 2027").
- Student accounts (Supabase auth) + My Profile page. Auth flows: sign-up (full name, college email, enrollment number, password), log-in, "Forgot password" reset email, email verification required before account is active.
- Event registration: Register button on each event details page; only logged-in, email-verified students can register. Guests see "Log in to register"; unverified users see a verify-first note.

## Brand personality & voice

- Clean, simple, student-friendly; key info (dates, times, venues, account details) at a glance.
- Friendly empty/error states ("No events found" with one-tap "Clear filters"); gentle non-blocking notices on profile for flagged accounts.

## Visual design & UX direction

- Clean teal-and-white palette across all pages including auth/profile/registration.
- Consistent horizontal alignment: header, page heading, cards, footer share same padding on all screens.
- Home: search box + club dropdown filter above single-column (phone) / multi-column grid of event cards (poster, name, date, time, venue, club).
- Details page: large poster, key info at a glance, full description, "All Events" back button, Register button / registration states.
- Header shows "Log in" for guests, "My Profile" when signed in.
- Profile page: locked fields (email, enrollment, name, department, admission year) read-only; editable fields (mobile number, current year of study).
- Registration form mirrors profile pattern: profile-derived fields locked; mobile + year editable, pre-filled, validated (10-digit mobile, year 1–10). Post-registration prompt "Save these details for next time?" with Save / Not now. Success state: "You're registered!" and "You're registered for this event" replaces the button.
- Auth UX: dedicated sign-up/log-in/forgot-password screens plus "check your email" screen; sample-style placeholders (enrollment format, not real values). Shared domain-suffix constant used by log-in/forgot-password screens.
- Lucide icons for logos/branding (per template convention).

## Decisions, constraints & rationale

- Stack: Vite + React + Tailwind; `@/` alias; no extra UI/icon packages (per `.bolt/prompt`).
- Navigation: hash-based routing (no router library).
- Supabase via `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` in `.env`; `profiles` table with strict RLS — students see/edit only their own row; protected fields blocked at DB level, not just UI.
- **College email:** only addresses ending in exactly `@ldce.ac.in` accepted (replaced legacy `@ld.ac.in`); enforced client-side AND server-side (DB check). Email verification required.
- **Email format `24itabc001@ldce.ac.in`:** admission year (24), department letters (it), first three letters of name (abc), three-digit serial (001). Validation, placeholders, and code parsing updated accordingly.
- **Serial-match rule:** at sign-up the email's three-digit number must equal the last three digits of the enrollment number; mismatch blocks sign-up, re-checked server-side.
- Existing admission-year mismatch and email-department (`it` → dept 16) review flags kept.
- **Enrollment number format (validated client + server, DB constraint):** exactly 12 digits — admission year, institute code `028`, program code `01` (regular B.E.), department code, 3-digit serial.
- **Department code map:** 02 Automobile, 03 Biomedical, 05 Chemical, 06 Civil, 07 Computer, 09 Electrical, 11 Electronics & Communication, 13 Environmental, 16 Information Technology, 17 Instrumentation & Control, 19 Mechanical, 26 Rubber Technology, 29 Textile Technology, 41 Robotics and Automation; others rejected. Department and admission year auto-fill from enrollment number.
- **Non-blocking admin-review flags:** program code ≠ 01, email/enrollment admission-year mismatch, or email "it" with enrollment department ≠ 16. Sign-up always succeeds; gentle profile notice; flags read-only for students. `duplicate_enrollment` flag works alongside.
- **Registrations table:** one registration per account per event enforced at DB level; RLS lets students insert/see only their own rows; registrations immutable for students. Profile update after registration happens only if the student explicitly chooses "Save".
- Column-level grants re-asserted after RLS setup revealed overly broad `anon`/`authenticated` table privileges.
- **Trigger role-check fix (new):** the profile-protection trigger originally blocked any update without a student session — including Supabase's background email-confirmation update that flips the profile to active, causing "Database error updating user" on sign-up and on retrying an unverified email. Fixed so the guard applies only when a real authenticated student session exists; server-side auth flows pass through. Student lockout unchanged (verified: enrollment edit still blocked). Supabase auth reports only this generic error message for trigger failures — debug by reproducing the auth-service path directly, not via admin-role inserts (those bypass the failure).
- Enrollment number immutable by students; only an admin could change it.
- Sample event data stays in a data module; backend swap applies to accounts/profiles and registrations; events remain sample-data.
- Dev-server cache can cause stale "missing module" errors — verify via clean build before assuming real problems.

## Open questions & assumptions

- Project's Supabase email-confirmation switch may be off — if new accounts activate without verification email, user must enable it.
- No admin UI yet: duplicate-enrollment, format-anomaly flags, and registration records await an admin interface.
- Poster images are stock photos; real club-supplied posters may be needed later.
- Registrations are student-private; whether organizers/admins can view attendance lists is undecided.
- `@ld.ac.in` accounts would be legacy; none exist since the domain change landed before real use.