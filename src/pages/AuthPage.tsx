import { useState } from 'react';
import { Users } from 'lucide-react';
import SignUpForm from '@/pages/auth/SignUpForm';
import LogInForm from '@/pages/auth/LogInForm';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import { navigateTo } from '@/hooks/useHashRoute';

type Mode = 'login' | 'signup' | 'forgot';

function CheckYourEmail({ email }: { email?: string }) {
  return (
    <div className="text-center space-y-3">
      <h1 className="text-2xl font-bold text-gray-900">Check your email</h1>
      <p className="text-gray-500">
        We sent a verification link to{' '}
        {email ? <span className="font-medium text-gray-700">{email}</span> : 'your college email'}.
        Confirm it to activate your account, then log in.
      </p>
      <button
        onClick={() => navigateTo('/login')}
        className="mt-2 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 transition-colors"
      >
        Go to log in
      </button>
    </div>
  );
}

export default function AuthPage({
  initialMode = 'login',
  justSignedUp = false,
  signupEmail,
}: {
  initialMode?: Mode;
  justSignedUp?: boolean;
  signupEmail?: string;
}) {
  const [mode, setMode] = useState<Mode>(justSignedUp ? 'login' : initialMode);

  let body;
  if (justSignedUp) {
    body = <CheckYourEmail email={signupEmail} />;
  } else if (mode === 'signup') {
    body = <SignUpForm onDone={(email: string) => navigateTo(`/signup-success?email=${encodeURIComponent(email)}`)} />;
  } else if (mode === 'forgot') {
    body = <ForgotPasswordPage onDone={() => setMode('login')} />;
  } else {
    body = <LogInForm onForgot={() => setMode('forgot')} />;
  }

  const title =
    justSignedUp
      ? undefined
      : mode === 'signup'
        ? 'Create your account'
        : mode === 'forgot'
          ? 'Reset your password'
          : 'Welcome back';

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
        </div>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white rounded-2xl shadow-sm ring-1 ring-gray-200 p-6 sm:p-8">
          {title && (
            <h1 className="text-2xl font-bold text-gray-900 mb-6">{title}</h1>
          )}
          {body}
          {!justSignedUp && mode !== 'forgot' && (
            <p className="mt-6 text-center text-sm text-gray-500">
              {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <button
                onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
                className="text-teal-700 font-medium hover:text-teal-800"
              >
                {mode === 'login' ? 'Sign up' : 'Log in'}
              </button>
            </p>
          )}
        </div>
        <p className="mt-4 text-center text-sm">
          <button
            onClick={() => navigateTo('/')}
            className="text-gray-500 hover:text-gray-700"
          >
            Continue browsing events without an account
          </button>
        </p>
      </main>
    </div>
  );
}
