import { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Profile } from '@/lib/student';

interface RegistrationFormProps {
  eventId: string;
  eventName: string;
  profile: Profile;
  onClose: () => void;
  onSuccess: () => void;
}

export default function RegistrationForm({
  eventId,
  eventName,
  profile,
  onClose,
  onSuccess,
}: RegistrationFormProps) {
  const { user } = useAuth();
  const [mobile, setMobile] = useState(profile.mobile_number ?? '');
  const [year, setYear] = useState(profile.year_of_study ? String(profile.year_of_study) : '');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [askSave, setAskSave] = useState(false);
  const [pendingRegistration, setPendingRegistration] = useState<{
    mobile_number: string;
    year_of_study: number;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const detailsChanged =
    mobile.trim() !== (profile.mobile_number ?? '') ||
    (year.trim() === '' ? null : Number(year)) !== profile.year_of_study;

  const validate = (m: string, y: string): string => {
    if (m === '') return 'Please enter your mobile number.';
    if (!/^[0-9]{10}$/.test(m)) return 'Please enter a valid 10-digit mobile number.';
    if (y === '') return 'Please enter your current year of study.';
    const yNum = Number(y);
    if (!Number.isInteger(yNum) || yNum < 1 || yNum > 10)
      return 'Year of study must be a number between 1 and 10.';
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!user) return;

    const mobileTrimmed = mobile.replace(/\s/g, '');
    const validationError = validate(mobileTrimmed, year.trim());
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.rpc('register_for_event', {
      p_event_id: eventId,
      p_mobile: mobileTrimmed,
      p_year_of_study: Number(year.trim()),
    });
    setSubmitting(false);

    if (error) {
      setFormError(error.message);
      return;
    }

    if (detailsChanged) {
      setPendingRegistration({ mobile_number: mobileTrimmed, year_of_study: Number(year.trim()) });
      setAskSave(true);
    } else {
      onSuccess();
    }
  };

  const handleSaveYes = async () => {
    if (!pendingRegistration) return;
    setSubmitting(true);
    await supabase
      .from('profiles')
      .update({
        mobile_number: pendingRegistration.mobile_number,
        year_of_study: pendingRegistration.year_of_study,
      })
      .eq('id', profile.id);
    setSubmitting(false);
    setAskSave(false);
    setPendingRegistration(null);
    onSuccess();
  };

  const handleSaveNo = () => {
    setAskSave(false);
    setPendingRegistration(null);
    onSuccess();
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-gray-900/50"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 pt-5 sm:px-6">
          <h2 className="text-lg font-semibold text-gray-900">Register for {eventName}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {askSave ? (
          <div className="px-5 pb-6 pt-4 sm:px-6 space-y-4">
            <p className="text-sm text-gray-600">
              Save these details for next time? We'll fill them in automatically on future forms.
            </p>
            <div className="rounded-xl bg-white ring-1 ring-gray-200 px-4 py-3 text-sm text-gray-900">
              <p>
                <span className="text-gray-400">Mobile:</span> {pendingRegistration?.mobile_number}
              </p>
              <p>
                <span className="text-gray-400">Year of study:</span>{' '}
                {pendingRegistration?.year_of_study}
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleSaveYes}
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Saving…' : 'Save'}
              </button>
              <button
                onClick={handleSaveNo}
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors"
              >
                Not now
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="px-5 pb-6 pt-4 sm:px-6 space-y-4" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="regName" className="block text-sm font-medium text-gray-700 mb-1">
                  Name
                </label>
                <input
                  id="regName"
                  type="text"
                  value={profile.full_name}
                  readOnly
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 ring-1 ring-gray-200 text-gray-500 text-sm cursor-not-allowed"
                />
              </div>
              <div>
                <label htmlFor="regEmail" className="block text-sm font-medium text-gray-700 mb-1">
                  Email
                </label>
                <input
                  id="regEmail"
                  type="email"
                  value={user?.email ?? ''}
                  readOnly
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 ring-1 ring-gray-200 text-gray-500 text-sm cursor-not-allowed"
                />
              </div>
              <div>
                <label htmlFor="regEnr" className="block text-sm font-medium text-gray-700 mb-1">
                  Enrollment number
                </label>
                <input
                  id="regEnr"
                  type="text"
                  value={profile.enrollment_no}
                  readOnly
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 ring-1 ring-gray-200 text-gray-500 text-sm cursor-not-allowed"
                />
              </div>
              <div>
                <label htmlFor="regDept" className="block text-sm font-medium text-gray-700 mb-1">
                  Department
                </label>
                <input
                  id="regDept"
                  type="text"
                  value={profile.department ?? '—'}
                  readOnly
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 ring-1 ring-gray-200 text-gray-500 text-sm cursor-not-allowed"
                />
              </div>
              <div>
                <label htmlFor="regYearAdm" className="block text-sm font-medium text-gray-700 mb-1">
                  Admission year
                </label>
                <input
                  id="regYearAdm"
                  type="text"
                  value={profile.admission_year ?? '—'}
                  readOnly
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 ring-1 ring-gray-200 text-gray-500 text-sm cursor-not-allowed"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="regMobile" className="block text-sm font-medium text-gray-700 mb-1">
                  Mobile number
                </label>
                <input
                  id="regMobile"
                  type="tel"
                  inputMode="numeric"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  placeholder="e.g. 9876543210"
                />
              </div>
              <div>
                <label htmlFor="regYear" className="block text-sm font-medium text-gray-700 mb-1">
                  Current year of study
                </label>
                <input
                  id="regYear"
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

            {formError && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Registering…' : 'Confirm registration'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function RegistrationSuccess({ eventName, onClose }: { eventName: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-30 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-gray-900/50">
      <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl p-6 text-center">
        <span className="mx-auto w-12 h-12 rounded-full bg-teal-50 flex items-center justify-center">
          <CheckCircle2 className="w-7 h-7 text-teal-600" />
        </span>
        <h2 className="mt-4 text-lg font-semibold text-gray-900">You're registered!</h2>
        <p className="mt-1 text-sm text-gray-500">
          Your spot for {eventName} is confirmed. See you there!
        </p>
        <button
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
}

export function useRegistration(eventId: string) {
  const { user } = useAuth();
  const [registered, setRegistered] = useState<boolean | null>(null);

  useEffect(() => {
    if (!user) {
      setRegistered(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('event_registrations')
        .select('id, status')
        .eq('event_id', eventId)
        .eq('user_id', user.id)
        .maybeSingle();
      if (!cancelled) setRegistered(data?.status === 'confirmed');
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId, user]);

  return registered;
}
