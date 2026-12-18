import { cn } from '../../utils/cn';
import { NavLink } from 'react-router-dom';
import { 
  Home, CheckSquare, Calendar, Timer, Monitor, 
  User, Settings, LogOut, ChevronLeft, Sun, Moon, Monitor as MonitorIcon,
  X 
} from 'lucide-react';
import { useThemeStore } from '../../stores/themeStore';
import { useAuthStore } from '../../stores/authStore';
import { User as UserType } from '@dayline/shared';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}

interface SidebarProps {
  items: NavItem[];
  currentPath: string;
  onNavigate: (path: string) => void;
  user: UserType | null;
  onLogout: () => void;
  isMobile?: boolean;
  onClose?: () => void;
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  home: Home,
  'check-square': CheckSquare,
  calendar: Calendar,
  timer: Timer,
  monitor: Monitor,
};

export function Sidebar({ 
  items, 
  currentPath, 
  onNavigate, 
  user, 
  onLogout,
  isMobile = false,
  onClose 
}: SidebarProps) {
  const { theme, resolvedTheme, setTheme } = useThemeStore();
  const [collapsed, setCollapsed] = React.useState(false);

  const isActive = (path: string) => {
    if (path === '/overview') return currentPath === '/overview';
    return currentPath.startsWith(path);
  };

  const getIcon = (name: string) => {
    const Icon = iconMap[name] || Home;
    return <Icon className="w-5 h-5 flex-shrink-0" />;
  };

  if (isMobile) {
    return (
      <div className="flex flex-col h-full">
        {/* Mobile header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-heading-sm font-semibold">DAYLINE</h2>
          <button onClick={onClose} className="btn btn-ghost btn-icon p-2" aria-label="Close menu">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {items.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => onNavigate(item.path)}
              className={({ isActive: active }) => cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-body transition-colors',
                active 
                  ? 'bg-accent-primary/10 text-accent-primary font-medium' 
                  : 'text-text-secondary hover:text-text-primary hover:bg-surface-secondary'
              )}
            >
              {getIcon(item.icon)}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* User section */}
        {user && (
          <div className="p-3 border-t border-border">
            <div className="flex items-center gap-3 px-3 py-2">
              <div className="w-10 h-10 rounded-full bg-accent-primary/20 flex items-center justify-center">
                <User className="w-5 h-5 text-accent-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-body-sm font-medium text-text-primary truncate">{user.name}</p>
                <p className="text-caption text-text-secondary truncate">{user.email}</p>
              </div>
            </div>
            <div className="px-2 space-y-1 mt-2">
              <button className={cn(
                'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-body text-text-secondary',
                'hover:text-text-primary hover:bg-surface-secondary transition-colors'
              )}>
                <Settings className="w-5 h-5" />
                Settings
              </button>
              <button 
                onClick={onLogout}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-body text-danger',
                  'hover:bg-danger/10 transition-colors'
                )}
              >
                <LogOut className="w-5 h-5" />
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <aside className={cn(
      'flex flex-col h-screen bg-surface border-r border-border transition-all duration-200',
      collapsed ? 'w-16' : 'w-64'
    )}>
      {/* Header */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-border">
        {!collapsed && (
          <h1 className="text-heading-sm font-semibold text-text-primary">DAYLINE</h1>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="btn btn-ghost btn-icon p-1.5 rounded-lg flex-shrink-0"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <ChevronLeft className={cn('w-5 h-5 transition-transform', collapsed && 'rotate-180')} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {items.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={() => onNavigate(item.path)}
            className={({ isActive: active }) => cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-body transition-colors',
              'overflow-hidden',
              active 
                ? 'bg-accent-primary/10 text-accent-primary font-medium' 
                : 'text-text-secondary hover:text-text-primary hover:bg-surface-secondary'
            )}
            title={collapsed ? item.label : undefined}
          >
            {getIcon(item.icon)}
            {!collapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Theme toggle */}
      <div className="px-3 py-2 border-t border-border">
        <button
          onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          className={cn(
            'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-body text-text-secondary',
            'hover:text-text-primary hover:bg-surface-secondary transition-colors',
            collapsed && 'justify-center'
          )}
          title={collapsed ? `Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode` : undefined}
        >
          {resolvedTheme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          {!collapsed && <span>Switch to {resolvedTheme === 'dark' ? 'light' : 'dark'} mode</span>}
        </button>
      </div>

      {/* User section */}
      {user && (
        <div className="p-3 border-t border-border">
          {!collapsed ? (
            <div className="space-y-2">
              <div className="flex items-center gap-3 px-3 py-2">
                <div className="w-10 h-10 rounded-full bg-accent-primary/20 flex items-center justify-center flex-shrink-0">
                  <User className="w-5 h-5 text-accent-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-body-sm font-medium text-text-primary truncate">{user.name}</p>
                  <p className="text-caption text-text-secondary truncate">{user.email}</p>
                </div>
              </div>
              <button className={cn(
                'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-body text-text-secondary',
                'hover:text-text-primary hover:bg-surface-secondary transition-colors'
              )}>
                <Settings className="w-5 h-5" />
                <span>Settings</span>
              </button>
              <button 
                onClick={onLogout}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-body text-danger',
                  'hover:bg-danger/10 transition-colors'
                )}
              >
                <LogOut className="w-5 h-5" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <button 
                className="w-full btn btn-ghost btn-icon p-2 justify-center"
                title="Profile"
              >
                <User className="w-5 h-5 text-text-secondary" />
              </button>
              <button 
                onClick={onLogout}
                className="w-full btn btn-ghost btn-icon p-2 justify-center text-danger"
                title="Sign out"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}