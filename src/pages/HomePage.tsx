import { useEffect, useState } from 'react';
import { CalendarDays, Clock, GraduationCap, MapPin, Search, Users, X, UserCircle2 } from 'lucide-react';
import { events, type Event } from '@/data/events';
import { useAuth } from '@/context/AuthContext';
import { navigateTo } from '@/hooks/useHashRoute';

function EventCard({ event }: { event: Event }) {
  return (
    <a
      href={`#/events/${event.id}`}
      className="group block bg-white rounded-2xl overflow-hidden shadow-sm ring-1 ring-gray-200 transition-all duration-200 hover:shadow-lg hover:ring-gray-300 hover:-translate-y-0.5"
    >
      <div className="aspect-[16/9] overflow-hidden bg-gray-100">
        <img
          src={event.poster}
          alt={`${event.name} poster`}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
      <div className="p-4">
        <p className="text-xs font-medium text-teal-700 uppercase tracking-wide">{event.club}</p>
        <h3 className="mt-1 text-lg font-semibold text-gray-900 leading-snug">{event.name}</h3>
        <div className="mt-3 space-y-1.5 text-sm text-gray-600">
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
        </div>
      </div>
    </a>
  );
}

export default function HomePage() {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [club, setClub] = useState('All');

  const clubs = ['All', ...Array.from(new Set(events.map((e) => e.club))).sort()];

  const filtered = events.filter((e) => {
    const matchesClub = club === 'All' || e.club === club;
    const matchesQuery = query.trim() === '' || e.name.toLowerCase().includes(query.trim().toLowerCase());
    return matchesClub && matchesQuery;
  });

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center">
            <Users className="w-5 h-5 text-white" />
          </span>
          <span className="text-xl font-bold text-gray-900 tracking-tight">
            EventHandler<span className="text-teal-600">X</span>
          </span>
          <nav className="ml-auto">
            {user ? (
              <div className="flex items-center gap-4">
                <button
                  onClick={() => navigateTo('/my-campus')}
                  className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-teal-700 transition-colors"
                >
                  <GraduationCap className="w-5 h-5" />
                  My Campus
                </button>
                <button
                  onClick={() => navigateTo('/profile')}
                  className="inline-flex items-center gap-2 text-sm font-medium text-teal-700 hover:text-teal-800"
                >
                  <UserCircle2 className="w-5 h-5" />
                  My Profile
                </button>
              </div>
            ) : (
              <button
                onClick={() => navigateTo('/login')}
                className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 transition-colors"
              >
                Log in
              </button>
            )}
          </nav>
        </div>
      </header>

      <div className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <main className="py-8">
          <section className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Upcoming Events</h1>
            <p className="mt-1 text-gray-500">
              {filtered.length} of {events.length} events. Tap one to see the details.
            </p>
          </section>

          <section className="mb-6 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search events by name"
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-900 placeholder:text-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 transition-shadow"
              />
              {query !== '' && (
                <button
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <select
              value={club}
              onChange={(e) => setClub(e.target.value)}
              aria-label="Filter by club"
              className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 transition-shadow"
            >
              {clubs.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All clubs' : c}
                </option>
              ))}
            </select>
          </section>

          {filtered.length > 0 ? (
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </section>
          ) : (
            <section className="rounded-2xl bg-white ring-1 ring-gray-200 px-6 py-12 text-center">
              <span className="mx-auto w-12 h-12 rounded-full bg-teal-50 flex items-center justify-center">
                <Search className="w-6 h-6 text-teal-700" />
              </span>
              <h2 className="mt-4 text-lg font-semibold text-gray-900">No events found</h2>
              <p className="mt-1 text-gray-500">
                Nothing matches your search or club filter. Try a different name or club.
              </p>
              <button
                onClick={() => {
                  setQuery('');
                  setClub('All');
                }}
                className="mt-5 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 transition-colors"
              >
                Clear filters
              </button>
            </section>
          )}
        </main>
      </div>

      <footer className="border-t border-gray-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 text-sm text-gray-400">
          EventHandlerX — your campus events, all in one place.
        </div>
      </footer>
    </div>
  );
}
