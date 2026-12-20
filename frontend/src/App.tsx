import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from './stores/authStore';
import { FullPageLoader, RequireAuth, RequireGuest, RouteFallback } from './components/layout/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const OverviewPage = lazy(() => import('./pages/OverviewPage'));
const TasksPage = lazy(() => import('./pages/TasksPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const FocusPage = lazy(() => import('./pages/FocusPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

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
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="focus" element={<FocusPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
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

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    );
  }

  return null;
}

/** Exported for tests that need the suspense fallback in isolation. */
export { RouteFallback };