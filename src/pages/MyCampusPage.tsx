import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, Clock, Hash, MapPin, Search, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { navigateTo } from '@/hooks/useHashRoute';
import { events, getEventById } from '@/data/events';

type Filter = 'all' | 'upcoming' | 'completed' | 'cancelled';

interface RegistrationRow {
  id: string;
  event_id: string;
  status: 'confirmed' | 'cancelled';
  created_at: string;
}

function eventStart(eventId: string): Date | null {
  const e = events.find((ev) => ev.id === eventId);
  return e ? new Date(`${e.date} ${e.time.split('–')[0].trim()}`) : null;
}

function statusOf(reg: RegistrationRow): Exclude<Filter, 'all'> {
  if (reg.status === 'cancelled') return 'cancelled';
  const start = eventStart(reg.event_id);
  return start && start.getTime() < Date.now() ? 'completed' : 'upcoming';
}

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

const STATUS_BADGES: Record<Exclude<Filter, 'all'>, string> = {
  upcoming: 'bg-teal-50 text-teal-700',
  completed: 'bg-gray-100 text-gray-500',
  cancelled: 'bg-red-50 text-red-600',
};

export default function MyCampusPage() {
  const { user, signOut } = useAuth();
  const [regs, setRegs] = useState<RegistrationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('event_registrations')
        .select('id, event_id, status, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (cancelled) return;
      if (error) setLoadError('We couldn\u2019t load your registrations. Please try again.');
      else setRegs((data ?? []) as RegistrationRow[]);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, confirmCancelId]);

  const enriched = useMemo(
    () => regs.map((r) => ({ ...r, derived: statusOf(r) })),
    [regs]
  );

  const counts = useMemo(
    () => ({
      total: enriched.length,
      upcoming: enriched.filter((r) => r.derived === 'upcoming').length,
      completed: enriched.filter((r) => r.derived === 'completed').length,
      cancelled: enriched.filter((r) => r.derived === 'cancelled').length,
    }),
    [enriched]
  );

  const visible = filter === 'all' ? enriched : enriched.filter((r) => r.derived === filter);

  const handleCancel = async () => {
    if (!confirmCancelId) return;
    setCancelling(true);
    setActionError('');
    const { error } = await supabase.rpc('cancel_registration', {
      p_registration_id: confirmCancelId,
    });
    setCancelling(false);
    if (error) {
      setActionError(error.message);
      return;
    }
    setConfirmCancelId(null);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <button
            onClick={() => navigateTo('/')}
            className="inline-flex items-center gap-2 text-gray-600 hover:text-teal-700 font-medium transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Events
          </button>
          <button
            onClick={() => signOut()}
            className="text-sm text-gray-500 hover:text-teal-700 font-medium transition-colors"
          >
            Log out
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-2xl font-bold text-gray-900">My Campus</h1>
        <p className="mt-1 text-gray-500">Your campus life, all in one place.</p>

        <section className="mt-6 grid grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl ring-1 ring-gray-200 shadow-sm px-5 py-4">
            <p className="text-xs text-gray-400 uppercase tracking-wide">Total registrations</p>
            <p className="mt-1 text-3xl font-bold text-gray-900">{counts.total}</p>
          </div>
          <div className="bg-white rounded-2xl ring-1 ring-gray-200 shadow-sm px-5 py-4">
            <p className="text-xs text-gray-400 uppercase tracking-wide">Upcoming events</p>
            <p className="mt-1 text-3xl font-bold text-teal-700">{counts.upcoming}</p>
          </div>
        </section>

        <section className="mt-6 flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                filter === f.key
                  ? 'bg-teal-600 text-white'
                  : 'bg-white ring-1 ring-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </section>

        {loading ? (
          <p className="mt-8 text-sm text-gray-500 text-center">Loading your registrations…</p>
        ) : loadError ? (
          <div className="mt-8 rounded-2xl bg-white ring-1 ring-gray-200 px-6 py-10 text-center">
            <p className="text-sm text-red-600">{loadError}</p>
          </div>
        ) : visible.length === 0 ? (
          <div className="mt-6 rounded-2xl bg-white ring-1 ring-gray-200 px-6 py-12 text-center">
            <span className="mx-auto w-12 h-12 rounded-full bg-teal-50 flex items-center justify-center">
              <Search className="w-6 h-6 text-teal-700" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-gray-900">
              {filter === 'all' ? 'No registrations yet' : `Nothing ${filter} here`}
            </h2>
            <p className="mt-1 text-gray-500">
              {filter === 'all'
                ? 'Explore upcoming campus events and grab your spot.'
                : 'Try another filter to see your other registrations.'}
            </p>
            {filter === 'all' && (
              <button
                onClick={() => navigateTo('/')}
                className="mt-5 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 transition-colors"
              >
                Browse events
              </button>
            )}
          </div>
        ) : (
          <section className="mt-6 space-y-4">
            {visible.map((reg) => {
              const event = getEventById(reg.event_id);
              if (!event) return null;
              const canCancel = reg.derived === 'upcoming';
              return (
                <article
                  key={reg.id}
                  className="bg-white rounded-2xl ring-1 ring-gray-200 shadow-sm overflow-hidden"
                >
                  <div className="flex flex-col sm:flex-row">
                    <img
                      src={event.poster}
                      alt={`${event.name} poster`}
                      loading="lazy"
                      className="sm:w-44 h-40 sm:h-auto w-full object-cover shrink-0"
                    />
                    <div className="p-4 flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-lg font-semibold text-gray-900 leading-snug">
                          {event.name}
                        </h3>
                        <span
                          className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_BADGES[reg.derived]}`}
                        >
                          {reg.derived.charAt(0).toUpperCase() + reg.derived.slice(1)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-teal-700 uppercase tracking-wide">
                        {event.club}
                      </p>
                      <div className="mt-2 space-y-1 text-sm text-gray-600">
                        <p className="flex items-center gap-2">
                          <CalendarDays className="w-4 h-4 shrink-0 text-gray-400" />
                          {event.date}
                        </p>
                        <p className="flex items-center gap-2">
                          <Clock className="w-4 h-4 shrink-0 text-gray-400" />
                          {event.time}
                        </p>
                        <p className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 shrink-0 text-gray-400" />
                          <span className="truncate">{event.venue}</span>
                        </p>
                        <p className="flex items-center gap-2 text-xs text-gray-400">
                          <Hash className="w-3.5 h-3.5 shrink-0" />
                          Registration ID: {reg.id.slice(0, 8).toUpperCase()}
                        </p>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <a
                          href={`#/events/${event.id}`}
                          className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 transition-colors"
                        >
                          View Details
                        </a>
                        {canCancel && (
                          <button
                            onClick={() => {
                              setActionError('');
                              setConfirmCancelId(reg.id);
                            }}
                            className="px-4 py-2 rounded-xl bg-white ring-1 ring-gray-200 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors"
                          >
                            Cancel registration
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {confirmCancelId && (
        <div className="fixed inset-0 z-30 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-gray-900/50">
          <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl p-6">
            <h2 className="text-lg font-semibold text-gray-900">Cancel this registration?</h2>
            <p className="mt-1 text-sm text-gray-500">
              Your spot will be released and the registration will be marked Cancelled. You can
              register again as long as the event hasn't started.
            </p>
            {actionError && (
              <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {actionError}
              </p>
            )}
            <div className="mt-5 flex gap-3">
              <button
                onClick={handleCancel}
                disabled={cancelling}
                className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-60 transition-colors"
              >
                {cancelling ? 'Cancelling…' : 'Yes, cancel it'}
              </button>
              <button
                onClick={() => {
                  setConfirmCancelId(null);
                  setActionError('');
                }}
                disabled={cancelling}
                className="flex-1 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors"
              >
                Keep it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
