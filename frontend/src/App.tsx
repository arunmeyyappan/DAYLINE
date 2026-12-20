import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AppErrorBoundary } from './components/layout/AppErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import {
  FullPageLoader,
  RequireAuth,
  RequireGuest,
  RouteFallback,
} from './components/layout/ProtectedRoute';
import { useAuthStore } from './stores/authStore';
import { useThemeStore } from './stores/themeStore';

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
  useEffect(() => {
    void useAuthStore.getState().bootstrap();
  }, []);

  // Follow OS colour changes while the "System" theme is selected.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      const theme = useThemeStore.getState();
      if (theme.mode === 'system') theme.apply();
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return (
    <>
      <AppErrorBoundary>
        {/* Lazy guest pages (and NotFound) suspend outside AppShell, so the
            router tree needs its own Suspense boundary. */}
        <Suspense fallback={<FullPageLoader />}>
          <Routes>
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
      </AppErrorBoundary>

      <Toaster
        position="top-center"
        gutter={10}
        containerStyle={{ top: 16, zIndex: 90 }}
        toastOptions={{
          duration: 3600,
          style: {
            background: 'rgb(var(--surface))',
            color: 'rgb(var(--ink))',
            border: '1px solid var(--line)',
            borderRadius: '16px',
            padding: '10px 14px',
            fontSize: '13px',
            fontWeight: 500,
            lineHeight: 1.45,
            boxShadow: 'var(--shadow-lift)',
            maxWidth: 'min(420px, calc(100vw - 32px))',
          },
          success: {
            iconTheme: {
              primary: 'rgb(var(--success))',
              secondary: 'rgb(var(--surface))',
            },
          },
          error: {
            iconTheme: {
              primary: 'rgb(var(--danger))',
              secondary: 'rgb(var(--surface))',
            },
          },
        }}
      />
    </>
  );
}

/** Exported for tests that need the suspense fallback in isolation. */
export { RouteFallback };
