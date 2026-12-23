import { useEffect } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import HomePage from '@/pages/HomePage';
import EventDetailsPage from '@/pages/EventDetailsPage';
import AuthPage from '@/pages/AuthPage';
import ProfilePage from '@/pages/ProfilePage';
import MyCampusPage from '@/pages/MyCampusPage';
import ResetPasswordPage from '@/pages/ResetPasswordPage';
import { useHashRoute, navigateTo } from '@/hooks/useHashRoute';

function parseSignupSuccess(hash: string): string | undefined {
  const qIndex = hash.indexOf('?');
  if (qIndex === -1) return undefined;
  return new URLSearchParams(hash.slice(qIndex + 1)).get('email') ?? undefined;
}

function Routes({ route }: { route: string }) {
  const { session, loading } = useAuth();

  const protectedPages = ['/profile', '/my-campus'];
  if (protectedPages.includes(route) && !loading && !session) {
    return <AuthPage initialMode="login" />;
  }

  if (route.startsWith('/signup-success')) {
    return <AuthPage justSignedUp signupEmail={parseSignupSuccess(route)} />;
  }
  if (route.startsWith('/signup')) {
    return <AuthPage initialMode="signup" />;
  }
  if (route.startsWith('/login')) {
    return <AuthPage initialMode="login" />;
  }
  if (route.startsWith('/forgot-password')) {
    return <AuthPage initialMode="forgot" />;
  }
  if (route.startsWith('/reset-password')) {
    return <ResetPasswordPage />;
  }
  if (route.startsWith('/profile')) {
    return <ProfilePage />;
  }
  if (route.startsWith('/my-campus')) {
    return <MyCampusPage />;
  }
  if (route.startsWith('/events/')) {
    return <EventDetailsPage id={route.slice('/events/'.length)} />;
  }
  return <HomePage />;
}

function AuthGate() {
  const { session, loading } = useAuth();
  const route = useHashRoute();

  useEffect(() => {
    if (!loading && session && (route.startsWith('/login') || route.startsWith('/signup'))) {
      navigateTo('/profile');
    }
  }, [loading, session, route]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500 text-sm">Loading…</p>
      </div>
    );
  }

  return <Routes route={route} />;
}

function App() {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}

export default App;
