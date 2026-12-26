import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from './stores/authStore';
import { FullPageLoader, RequireAuth, RequireGuest, RouteFallback } from './components/layout/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage'));
const OverviewPage = lazy(() => import('./pages/OverviewPage'));
const TasksPage = lazy(() => import('./pages/TasksPage'));
const HabitsPage = lazy(() => import('./pages/HabitsPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const FocusPage = lazy(() => import('./pages/FocusPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const WeeklyReviewPage = lazy(() => import('./pages/WeeklyReviewPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

/** Authenticated app routes that should redirect guests to /login. */
const PROTECTED_APP_PATHS = [
  '/overview',
  '/tasks',
  '/habits',
  '/calendar',
  '/focus',
  '/analytics',
  '/review',
  '/settings',
] as const;

export default function App() {
  const authStatus = useAuthStore((state) => state.status);
  useEffect(() => {
    void useAuthStore.getState().bootstrap();
  }, []);

  if (authStatus === 'authenticated') {
    return (
      <Suspense fallback={<FullPageLoader />}>
        <Routes>
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route index element={<OverviewPage />} />
            <Route path="tasks" element={<TasksPage />} />
            <Route path="habits" element={<HabitsPage />} />
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="focus" element={<FocusPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="review" element={<WeeklyReviewPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="overview" element={<Navigate to="/" replace />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    );
  }

  if (authStatus === 'guest') {
    return (
      <Suspense fallback={<FullPageLoader />}>
        <Routes>
          <Route
            path="/"
            element={
              <RequireGuest>
                <LandingPage />
              </RequireGuest>
            }
          />

          <Route
            path="/login"
            element={
              <RequireGuest>
                <LoginPage />
              </RequireGuest>
            }
          />

          <Route
            path="/register"
            element={
              <RequireGuest>
                <RegisterPage />
              </RequireGuest>
            }
          />

          <Route
            path="/forgot-password"
            element={
              <RequireGuest>
                <ForgotPasswordPage />
              </RequireGuest>
            }
          />

          <Route
            path="/verify-email"
            element={
              <RequireGuest>
                <VerifyEmailPage />
              </RequireGuest>
            }
          />

          {/* Known app routes send guests to sign in (preserving the target)
              instead of showing a misleading 404 page. */}
          {PROTECTED_APP_PATHS.map((path) => (
            <Route
              key={path}
              path={path}
              element={<RequireAuth>{null}</RequireAuth>}
            />
          ))}

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    );
  }

  return null;
}

/** Exported for tests that need the suspense fallback in isolation. */
export { RouteFallback };