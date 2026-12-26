import { Suspense, useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BarChart3,
  CalendarDays,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Repeat,
  Settings as SettingsIcon,
  Timer,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { cn, firstName, initials } from '../../lib/utils';
import { useAuthStore } from '../../stores/authStore';
import { useThemeStore } from '../../stores/themeStore';
import { useUpdateSettings } from '../../hooks/queries';
import { NotificationsBell } from './NotificationsBell';
import { ReminderWatcher } from './ReminderWatcher';
import { ThemeToggle } from './ThemeToggle';
import { TimerEngine } from './TimerEngine';
import { TutorialStepper } from '../TutorialStepper';
import { CommandPalette } from './CommandPalette';
import { Logo, LogoLink } from './Logo';
import { RouteFallback } from './ProtectedRoute';

/** Circular profile avatar: Cloudinary photo when set, initials otherwise. */
function UserAvatar({
  name,
  avatarUrl,
  className,
}: {
  name: string;
  avatarUrl: string | null | undefined;
  className?: string;
}) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt=""
        referrerPolicy="no-referrer"
        className={cn(
          'shrink-0 rounded-xl object-cover ring-1 ring-line',
          className ?? 'h-9 w-9',
        )}
      />
    );
  }
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center rounded-xl bg-accent/12 text-[12px] font-semibold text-accent',
        className ?? 'h-9 w-9',
      )}
    >
      {initials(name)}
    </span>
  );
}

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/tasks', label: 'Tasks', icon: ListTodo },
  { to: '/habits', label: 'Habits', icon: Repeat },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/focus', label: 'Focus', icon: Timer },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/review', label: 'Review', icon: Sparkles },
];

function Sidebar() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  if (!user) return null;

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-line bg-surface/70 px-4 pb-5 pt-6 backdrop-blur-xl lg:flex">
      <div className="px-2">
        <Logo />
      </div>

      <nav aria-label="Primary" className="mt-9 flex flex-1 flex-col gap-1">
        <p className="mb-2 px-3 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-muted/70">
          Workspace
        </p>
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium transition-all duration-200',
                isActive
                  ? 'bg-accent/10 text-ink'
                  : 'text-muted hover:bg-surface2 hover:text-ink',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'grid h-8 w-8 place-items-center rounded-[10px] transition-colors',
                    isActive
                      ? 'bg-accent text-white shadow-[0_8px_18px_-8px_rgb(var(--accent)/0.85)] dark:text-[#0d0b1a]'
                      : 'bg-surface2 text-muted group-hover:text-ink',
                  )}
                >
                  <item.icon className="h-[17px] w-[17px]" aria-hidden="true" />
                </span>
                {item.label}
                {isActive ? (
                  <motion.span
                    layoutId="sidebar-active"
                    className="absolute -left-4 h-6 w-[3px] rounded-r-full bg-accent"
                    transition={{ type: 'spring', damping: 30, stiffness: 400 }}
                  />
                ) : null}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-2">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium transition-colors',
              isActive
                ? 'bg-accent/10 text-ink'
                : 'text-muted hover:bg-surface2 hover:text-ink',
            )
          }
        >
          <SettingsIcon className="h-[18px] w-[18px]" aria-hidden="true" />
          Settings
        </NavLink>

        <div className="rounded-2xl border border-line bg-surface p-3 shadow-soft">
          <div className="flex items-center gap-2.5">
            <UserAvatar name={user.name} avatarUrl={user.avatarUrl} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-ink">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-muted">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                void logout().then(() => toast.success('Signed out. See you soon.'));
              }}
              aria-label="Sign out"
              title="Sign out"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-danger/10 hover:text-danger"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}

function MobileHeader() {
  const user = useAuthStore((state) => state.user);

  return (
    <header className="glass sticky top-0 z-30 flex items-center justify-between gap-2 border-b px-4 py-2.5 lg:hidden">
      <LogoLink size={32} />
      <div className="flex items-center gap-0.5">
        <ThemeToggle />
        <NotificationsBell />
        <Link
          to="/settings"
          aria-label="Open settings"
          className="ml-1 overflow-hidden rounded-xl"
        >
          <UserAvatar
            name={user?.name ?? 'DAYLINE'}
            avatarUrl={user?.avatarUrl}
            className="h-8 w-8 text-[11px]"
          />
        </Link>
      </div>
    </header>
  );
}

function MobileNav() {
  return (
    <nav
      aria-label="Primary"
      className="glass safe-bottom fixed inset-x-0 bottom-0 z-40 border-t px-2 pt-1.5 lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-between gap-1">
        {NAV_ITEMS.map((item) => (
          <li key={item.to} className="flex-1">
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10.5px] font-medium transition-colors',
                  isActive ? 'text-accent' : 'text-muted hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'grid h-8 w-12 place-items-center rounded-full transition-colors',
                      isActive ? 'bg-accent/12' : 'bg-transparent',
                    )}
                  >
                    <item.icon className="h-[19px] w-[19px]" aria-hidden="true" />
                  </span>
                  {item.label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AppShell() {
  const user = useAuthStore((state) => state.user);
  const settings = useAuthStore((state) => state.settings);
  const applySettings = useThemeStore((state) => state.applySettings);
  const updateSettings = useUpdateSettings();
  const location = useLocation();
  const navigate = useNavigate();

  // Apply accent color and accessibility preferences from settings
  useEffect(() => {
    if (settings) {
      applySettings({
        accentColor: settings.accentColor,
        accessibility: settings.accessibility,
      });
    }
  }, [settings, applySettings]);

  // Navigate in-app when the user clicks a Web Push notification while the app
  // is already open (the service worker posts the target URL to this client).
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    const onMessage = (event: MessageEvent) => {
      const payload = event.data as { type?: string; url?: string } | null;
      if (
        payload?.type === 'NOTIFICATION_CLICK' &&
        typeof payload.url === 'string' &&
        payload.url.startsWith('/')
      ) {
        navigate(payload.url);
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [navigate]);

  // First-run product tour: shown until the user finishes or skips it.
  const showTutorial = Boolean(settings && !settings.onboardingCompleted);
  const completeTutorial = () => {
    updateSettings.mutate({ onboardingCompleted: true });
  };

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="min-h-dvh bg-bg">
      {showTutorial && <TutorialStepper onComplete={completeTutorial} />}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <Sidebar />
      <MobileHeader />
      <MobileNav />

      <div className="lg:pl-[248px]">
        <main
          id="main-content"
          className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pb-14 lg:pt-9"
        >
          <Suspense fallback={<RouteFallback />}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </Suspense>
        </main>
        <footer className="mx-auto hidden max-w-[1180px] items-center justify-between px-8 pb-6 text-[11.5px] text-muted/70 lg:flex">
          <span>
            {greeting}
            {user ? `, ${firstName(user.name)}` : ''} — {new Date().getFullYear()} DAYLINE
          </span>
          <span>Plan clearly. Focus deeply. Finish calmly.</span>
        </footer>
      </div>

      <TimerEngine />
      <ReminderWatcher />
      <CommandPalette />
    </div>
  );
}
