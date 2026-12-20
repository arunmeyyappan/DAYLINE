import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { LogoMark } from './Logo';
import { Skeleton } from '../ui/Skeleton';

export function FullPageLoader({ label = 'Loading your day…' }: { label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg px-6">
      <LogoMark size={44} className="animate-pulse" />
      <p className="text-sm text-muted" role="status" aria-live="polite">
        {label}
      </p>
    </div>
  );
}

/** Auth bootstrap gate: waits for /auth/me before deciding where to send you. */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const status = useAuthStore((state) => state.status);
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader />;
  if (status === 'guest') {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }
  return <>{children ?? <Outlet />}</>;
}

/** Login/Register pages bounce signed-in users back to the app. */
export function RequireGuest({ children }: { children: ReactNode }) {
  const status = useAuthStore((state) => state.status);
  if (status === 'loading') {
    return <FullPageLoader label="Checking your session…" />;
  }
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return <>{children}</>;
}

export function RouteFallback() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-44 rounded-card" />
        <Skeleton className="h-44 rounded-card" />
        <Skeleton className="h-44 rounded-card" />
      </div>
    </div>
  );
}
