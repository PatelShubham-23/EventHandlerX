import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Clock, MapPin, LogIn, Users } from 'lucide-react';
import { getEventById } from '@/data/events';
import { navigateTo } from '@/hooks/useHashRoute';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/student';
import RegistrationForm, {
  RegistrationSuccess,
  useRegistration,
} from '@/pages/event/RegistrationForm';

export default function EventDetailsPage({ id }: { id: string | undefined }) {
  const event = getEventById(id);
  const { session, user } = useAuth();
  const registered = useRegistration(event?.id ?? '');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [registrationSaved, setRegistrationSaved] = useState(false);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (!cancelled && data) setProfile(data as Profile);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!event) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Event not found</h1>
        <p className="mt-2 text-gray-500">
          The event you're looking for doesn't exist or has been removed.
        </p>
        <button
          onClick={() => navigateTo('/')}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 text-white font-medium hover:bg-teal-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to all events
        </button>
      </div>
    );
  }

  const isVerified = !!session && !!profile && profile.is_active;
  const isRegistered = registered === true || registrationSaved;
  const canRegister = isVerified && registered === false && !registrationSaved;

  const registerSection = () => {
    if (!session) {
      return (
        <button
          onClick={() => navigateTo('/login')}
          className="mt-6 w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 transition-colors"
        >
          <LogIn className="w-4 h-4" />
          Log in to register
        </button>
      );
    }
    if (registered === null) {
      return null;
    }
    if (isRegistered) {
      return (
        <button
          type="button"
          disabled
          className="mt-6 w-full py-3 rounded-xl bg-teal-600 text-white text-sm font-medium opacity-80 cursor-not-allowed"
        >
          Registered
        </button>
      );
    }
    if (!isVerified) {
      return (
        <div className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 text-center">
          Please verify your college email to register. Check your inbox for the confirmation link.
        </div>
      );
    }
    return (
      <button
        onClick={() => {
          setShowSuccess(false);
          setShowForm(true);
        }}
        disabled={!canRegister}
        className="mt-6 w-full py-3 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-60 transition-colors"
      >
        Register
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center">
          <button
            onClick={() => navigateTo('/')}
            className="inline-flex items-center gap-2 text-gray-600 hover:text-teal-700 font-medium transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            All Events
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pb-12">
        <div className="mt-6 rounded-2xl overflow-hidden ring-1 ring-gray-200 shadow-sm">
          <img
            src={event.poster}
            alt={`${event.name} poster`}
            className="w-full aspect-[16/9] object-cover"
          />
        </div>

        <div className="mt-6">
          <p className="text-sm font-medium text-teal-700 uppercase tracking-wide">{event.club}</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-gray-900 leading-tight">
            {event.name}
          </h1>
        </div>

        <dl className="mt-6 bg-white rounded-2xl ring-1 ring-gray-200 shadow-sm divide-y divide-gray-100">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5 text-teal-700" />
            </span>
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">Date</dt>
              <dd className="text-sm font-medium text-gray-900">{event.date}</dd>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-teal-700" />
            </span>
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">Time</dt>
              <dd className="text-sm font-medium text-gray-900">{event.time}</dd>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5 text-teal-700" />
            </span>
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">Venue</dt>
              <dd className="text-sm font-medium text-gray-900">{event.venue}</dd>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-teal-700" />
            </span>
            <div>
              <dt className="text-xs text-gray-400 uppercase tracking-wide">Organizing Club</dt>
              <dd className="text-sm font-medium text-gray-900">{event.club}</dd>
            </div>
          </div>
        </dl>

        <div className="mt-6">
          <h2 className="text-lg font-semibold text-gray-900">About this event</h2>
          <p className="mt-2 text-gray-600 leading-relaxed">{event.description}</p>
        </div>

        {registerSection()}
      </main>

      {showForm && profile && (
        <RegistrationForm
          eventId={event.id}
          eventName={event.name}
          profile={profile}
          onClose={() => {
            setShowForm(false);
            setShowSuccess(false);
          }}
          onSuccess={() => {
            setShowForm(false);
            setRegistrationSaved(true);
            setShowSuccess(true);
          }}
        />
      )}

      {showSuccess && (
        <RegistrationSuccess eventName={event.name} onClose={() => setShowSuccess(false)} />
      )}
    </div>
  );
}
