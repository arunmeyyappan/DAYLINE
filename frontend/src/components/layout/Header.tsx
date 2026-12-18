import { cn } from '../../utils/cn';
import { Menu, Bell, Sun, Moon, Monitor, User, LogOut, Settings, ChevronDown } from 'lucide-react';
import { useThemeStore } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import { format } from 'date-fns';
import { toUserTimezone } from '../../utils/date';
import { User as UserType } from '@dayline/shared';

interface HeaderProps {
  title: string;
  onMenuClick: () => void;
  user: UserType | null;
  onLogout: () => void;
}

export function Header({ title, onMenuClick, user, onLogout }: HeaderProps) {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useThemeStore();
  const [showUserMenu, setShowUserMenu] = React.useState(false);
  const [showThemeMenu, setShowThemeMenu] = React.useState(false);
  const [currentTime, setCurrentTime] = React.useState(() => toUserTimezone(new Date()));

  // Update time every second
  React.useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(toUserTimezone(new Date()));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('[data-user-menu]') && !target.closest('[data-theme-menu]')) {
        setShowUserMenu(false);
        setShowThemeMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleThemeSelect = (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme);
    setShowThemeMenu(false);
  };

  return (
    <header className="sticky top-0 z-[var(--z-sticky)] bg-background/80 backdrop-blur-md border-b border-border px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Menu button + Title */}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <button
            onClick={onMenuClick}
            className="btn btn-ghost btn-icon p-2 -ml-1"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <h1 className="text-heading-md font-semibold truncate">{title}</h1>
        </div>

        {/* Right: Time, Theme, Notifications, User */}
        <div className="flex items-center gap-2">
          {/* Live clock */}
          <time className="hidden sm:block text-body-sm text-text-secondary font-mono tabular-nums px-2 py-1 rounded-lg bg-surface-secondary">
            {format(currentTime, 'HH:mm:ss')}
          </time>

          {/* Theme selector */}
          <div className="relative" data-theme-menu>
            <button
              onClick={() => setShowThemeMenu(!showThemeMenu)}
              className="btn btn-ghost btn-icon p-2 rounded-lg"
              aria-label={`Current theme: ${theme}. Click to change.`}
              aria-expanded={showThemeMenu}
              aria-haspopup="menu"
            >
              {resolvedTheme === 'dark' ? (
                <Moon className="w-5 h-5" />
              ) : (
                <Sun className="w-5 h-5" />
              )}
            </button>
            
            {showThemeMenu && (
              <div className="absolute right-0 top-full mt-2 w-40 surface-card rounded-lg shadow-elevated py-1 animate-fade-in">
                {(['light', 'dark', 'system'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => handleThemeSelect(t)}
                    className={cn(
                      'w-full px-3 py-2 text-left text-body-sm flex items-center gap-2 transition-colors',
                      theme === t ? 'bg-accent-primary/10 text-accent-primary' : 'text-text-primary hover:bg-surface-secondary'
                    )}
                  >
                    {t === 'light' && <Sun className="w-4 h-4" />}
                    {t === 'dark' && <Moon className="w-4 h-4" />}
                    {t === 'system' && <Monitor className="w-4 h-4" />}
                    <span className="capitalize">{t}</span>
                    {theme === t && <ChevronDown className="w-4 h-4 ml-auto" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Notifications */}
          <button className="btn btn-ghost btn-icon p-2 rounded-lg relative" aria-label="Notifications">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-danger rounded-full" />
          </button>

          {/* User menu */}
          {user && (
            <div className="relative" data-user-menu>
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="btn btn-ghost btn-icon p-1.5 rounded-lg flex items-center gap-2"
                aria-expanded={showUserMenu}
                aria-haspopup="menu"
              >
                <div className="w-8 h-8 rounded-full bg-accent-primary/20 flex items-center justify-center">
                  <User className="w-4 h-4 text-accent-primary" />
                </div>
                <span className="hidden sm:block text-body-sm font-medium truncate max-w-[120px]">
                  {user.name}
                </span>
                <ChevronDown className="w-4 h-4 hidden sm:block" />
              </button>
              
              {showUserMenu && (
                <div className="absolute right-0 top-full mt-2 w-48 surface-card rounded-lg shadow-elevated py-1 animate-fade-in border border-border">
                  <div className="px-3 py-2 border-b border-border">
                    <p className="text-body-sm font-medium text-text-primary">{user.name}</p>
                    <p className="text-caption text-text-secondary truncate">{user.email}</p>
                  </div>
                  <button className="w-full px-3 py-2 text-left text-body-sm flex items-center gap-2 text-text-primary hover:bg-surface-secondary transition-colors">
                    <Settings className="w-4 h-4" />
                    Settings
                  </button>
                  <button 
                    onClick={onLogout}
                    className="w-full px-3 py-2 text-left text-body-sm flex items-center gap-2 text-danger hover:bg-surface-secondary transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}