import { useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, GraduationCap, Mail, ShieldAlert } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { navigateTo } from '@/hooks/useHashRoute';
import type { Profile } from '@/lib/student';

const REVIEW_LABELS: Record<string, string> = {
  program_code_not_regular_be:
    'Your enrollment number is not in the regular B.E. program format. An admin will review this.',
  admission_year_mismatch:
    'The admission year in your email and enrollment number don\u2019t match. An admin will review this.',
  email_department_mismatch:
    'Your email suggests Information Technology, but your enrollment number points to a different department. An admin will review this.',
};

export default function ProfilePage() {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [mobile, setMobile] = useState('');
  const [year, setYear] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        setLoadError('We couldn\u2019t load your profile. Please try again.');
      } else if (data) {
        setProfile(data as Profile);
        setMobile(data.mobile_number ?? '');
        setYear(data.year_of_study ? String(data.year_of_study) : '');
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage('');
    setSaveError('');
    if (!profile) return;

    const mobileTrimmed = mobile.trim();
    if (mobileTrimmed !== '' && !/^[0-9+\-\s()]{7,15}$/.test(mobileTrimmed)) {
      setSaveError('Please enter a valid mobile number.');
      return;
    }
    const yearNum = year.trim() === '' ? null : Number(year);
    if (yearNum !== null && (!Number.isInteger(yearNum) || yearNum < 1 || yearNum > 10)) {
      setSaveError('Year of study must be a number between 1 and 10.');
      return;
    }

    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        mobile_number: mobileTrimmed === '' ? null : mobileTrimmed,
        year_of_study: yearNum,
      })
      .eq('id', profile.id);
    setSaving(false);

    if (error) {
      setSaveError('Could not save your changes. Please try again.');
      return;
    }
    setSaveMessage('Profile updated.');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500 text-sm">Loading your profile…</p>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 text-center">
        <h1 className="text-xl font-bold text-gray-900">Profile unavailable</h1>
        <p className="mt-2 text-gray-500 max-w-sm">
          {loadError ||
            'Your profile is not active yet. Please confirm the verification email we sent you, then log in again.'}
        </p>
        <div className="mt-6 flex gap-3">
          <button
            onClick={() => navigateTo('/')}
            className="px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 transition-colors"
          >
            Go to events
          </button>
          <button
            onClick={() => signOut()}
            className="px-5 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            Log out
          </button>
        </div>
      </div>
    );
  }

  const showReviewNotices =
    profile.enrollment_flag === 'duplicate_enrollment' || (profile.review_reasons?.length ?? 0) > 0;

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
        <h1 className="text-2xl font-bold text-gray-900">My Profile</h1>

        {showReviewNotices && (
          <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-800 space-y-1">
              {profile.enrollment_flag === 'duplicate_enrollment' && (
                <p>Another account uses the same enrollment number. An admin will review this.</p>
              )}
              {(profile.review_reasons ?? []).map((reason) => (
                <p key={reason}>{REVIEW_LABELS[reason] ?? 'This account needs an admin review.'}</p>
              ))}
              <p className="text-xs text-amber-700">Your account still works normally.</p>
            </div>
          </div>
        )}

        <section className="mt-6 bg-white rounded-2xl ring-1 ring-gray-200 shadow-sm divide-y divide-gray-100">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5 text-teal-700" />
            </span>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide">College email</p>
              <p className="text-sm font-medium text-gray-900 break-all">
                {user?.email ?? '—'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5 text-teal-700" />
            </span>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide">Department</p>
              <p className="text-sm font-medium text-gray-900">
                {profile.department ?? '—'}
                {profile.admission_year ? ` · ${profile.admission_year}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center shrink-0">
              <BadgeCheck className="w-5 h-5 text-teal-700" />
            </span>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide">Enrollment number</p>
              <p className="text-sm font-medium text-gray-900">{profile.enrollment_no}</p>
            </div>
          </div>
        </section>

        <form
          onSubmit={handleSave}
          className="mt-6 bg-white rounded-2xl ring-1 ring-gray-200 shadow-sm p-5 sm:p-6"
        >
          <h2 className="text-lg font-semibold text-gray-900">Editable details</h2>
          <p className="mt-0.5 text-sm text-gray-500">
            You can update your mobile number and current year of study.
          </p>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mobile" className="block text-sm font-medium text-gray-700 mb-1">
                Mobile number
              </label>
              <input
                id="mobile"
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                placeholder="e.g. 9876543210"
              />
            </div>
            <div>
              <label htmlFor="yos" className="block text-sm font-medium text-gray-700 mb-1">
                Current year of study
              </label>
              <input
                id="yos"
                type="number"
                min={1}
                max={10}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                placeholder="e.g. 2"
              />
            </div>
          </div>

          {saveError && (
            <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{saveError}</p>
          )}
          {saveMessage && (
            <p className="mt-4 rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-800">
              {saveMessage}
            </p>
          )}

          <div className="mt-5 flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            {profile.full_name && (
              <span className="text-sm text-gray-500">Signed in as {profile.full_name}</span>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}
