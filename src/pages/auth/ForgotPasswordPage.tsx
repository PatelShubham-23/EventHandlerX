import { useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { COLLEGE_EMAIL_SUFFIX, isCollegeEmail } from '@/lib/student';

export default function ForgotPasswordPage({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isCollegeEmail(email.trim())) {
      setError(`Please enter your college email ending in ${COLLEGE_EMAIL_SUFFIX}.`);
      return;
    }
    setSubmitting(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo: `${window.location.origin}${window.location.pathname}#/reset-password` }
    );
    setSubmitting(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setSent(true);
  };

  return (
    <div className="space-y-4">
      {sent ? (
        <div className="rounded-xl bg-teal-50 px-4 py-4 text-sm text-teal-900">
          <p className="font-medium">Password reset email sent.</p>
          <p className="mt-1 text-teal-700">
            Check your inbox for a link to set a new password, then come back and log in.
          </p>
        </div>
      ) : (
        <>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="resetEmail" className="block text-sm font-medium text-gray-700 mb-1">
                College email
              </label>
              <input
                id="resetEmail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                placeholder={`e.g. 24itabc${COLLEGE_EMAIL_SUFFIX}`}
              />
              <p className="mt-1 text-xs text-gray-400">
                We'll send a password reset link to this address.
              </p>
            </div>
            {error && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Sending…' : 'Send reset link'}
            </button>
          </form>
          <div className="text-center">
            <button
              type="button"
              onClick={onDone}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Back to log in
            </button>
          </div>
        </>
      )}
    </div>
  );
}
