import { useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import PasswordInput from '@/components/PasswordInput';
import { COLLEGE_EMAIL_SUFFIX } from '@/lib/student';

export default function LogInPage({ onForgot }: { onForgot: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setSubmitting(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setSubmitting(false);
    if (signInError) setError(signInError.message);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="loginEmail" className="block text-sm font-medium text-gray-700 mb-1">
          College email
        </label>
        <input
          id="loginEmail"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          className="w-full px-3.5 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
          placeholder={`e.g. 24itabc001${COLLEGE_EMAIL_SUFFIX}`}
        />
      </div>

      <div>
        <label htmlFor="loginPassword" className="block text-sm font-medium text-gray-700 mb-1">
          Password
        </label>
        <PasswordInput
          id="loginPassword"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          placeholder="Your password"
        />
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-60 transition-colors"
      >
        {submitting ? 'Logging in…' : 'Log in'}
      </button>

      <div className="text-center">
        <button
          type="button"
          onClick={onForgot}
          className="text-sm text-teal-700 font-medium hover:text-teal-800"
        >
          Forgot password?
        </button>
      </div>
    </form>
  );
}
