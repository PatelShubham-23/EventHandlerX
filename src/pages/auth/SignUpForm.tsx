import { useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import PasswordInput from '@/components/PasswordInput';
import {
  COLLEGE_EMAIL_SUFFIX,
  SAMPLE_EMAIL,
  SAMPLE_ENROLLMENT,
  deriveFromEnrollment,
  isCollegeEmail,
  isValidEmailFormat,
  isValidEnrollment,
} from '@/lib/student';

export default function SignUpPage({ onDone }: { onDone: (email: string) => void }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [enrollmentNo, setEnrollmentNo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onEmailChange = (value: string) => {
    setEmail(value);
  };

  const onEnrollmentChange = (value: string) => {
    setEnrollmentNo(value.replace(/[^0-9]/g, '').slice(0, 12));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim() || !email.trim() || !enrollmentNo.trim() || !password) {
      setError('Please fill in all the fields.');
      return;
    }
    if (!isCollegeEmail(email.trim())) {
      setError(`Only college emails ending in ${COLLEGE_EMAIL_SUFFIX} can sign up.`);
      return;
    }
    if (!isValidEmailFormat(email.trim())) {
      setError('Email format must be like 24itabc001@ldce.ac.in — year, department letters, name letters and a 3-digit number.');
      return;
    }
    const emailSerial = email.trim().toLowerCase().split('@')[0].slice(-3);
    if (emailSerial !== enrollmentNo.slice(-3)) {
      setError(
        'The 3-digit number in your email must match the last 3 digits of your enrollment number (e.g. 24itabc001 matches 240280116001).'
      );
      return;
    }
    if (!isValidEnrollment(enrollmentNo)) {
      setError('Enrollment number must be 12 digits in the college format, e.g. 240280116001.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const { error: signUpError } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          enrollment_no: enrollmentNo,
        },
      },
    });
    setSubmitting(false);

    if (signUpError) {
      setError(signUpError.message);
      return;
    }
    onDone(email.trim().toLowerCase());
  };

  const derived = deriveFromEnrollment(enrollmentNo);
  const showDerived = derived.admissionYear !== null && derived.department !== null;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="fullName" className="block text-sm font-medium text-gray-700 mb-1">
          Full name
        </label>
        <input
          id="fullName"
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoComplete="name"
          className="w-full px-3.5 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
          placeholder="e.g. Aarav Patel"
        />
      </div>

      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
          College email
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          autoComplete="email"
          className="w-full px-3.5 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
          placeholder={`e.g. ${SAMPLE_EMAIL}`}
        />
        <p className="mt-1 text-xs text-gray-400">
          Format: 24itabc001{COLLEGE_EMAIL_SUFFIX} — the 3-digit number must match your enrollment number.
        </p>
      </div>

      <div>
        <label htmlFor="enrollment" className="block text-sm font-medium text-gray-700 mb-1">
          Enrollment number
        </label>
        <input
          id="enrollment"
          type="text"
          inputMode="numeric"
          value={enrollmentNo}
          onChange={(e) => onEnrollmentChange(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white ring-1 ring-gray-200 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
          placeholder={SAMPLE_ENROLLMENT}
        />
        <p className="mt-1 text-xs text-gray-400">
          12 digits, e.g. {SAMPLE_ENROLLMENT}. Cannot be changed later — only an admin can.
        </p>
      </div>

      {showDerived && (
        <div className="rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-900">
          <span className="font-medium">Admission year {derived.admissionYear}</span>
          {derived.department && <> · <span className="font-medium">{derived.department}</span></>}
          <span className="block text-xs text-teal-700 mt-0.5">
            Filled automatically from your enrollment number.
          </span>
        </div>
      )}

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
          Password
        </label>
        <PasswordInput
          id="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          placeholder="At least 6 characters"
        />
      </div>

      <div>
        <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-1">
          Confirm password
        </label>
        <PasswordInput
          id="confirmPassword"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          placeholder="Re-enter your password"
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
        {submitting ? 'Creating account…' : 'Create account'}
      </button>
    </form>
  );
}
