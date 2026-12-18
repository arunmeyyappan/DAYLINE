import { cn } from '../../utils/cn';
import { NavLink } from 'react-router-dom';
import { Home, CheckSquare, Calendar, Timer, Monitor } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}

interface BottomNavigationProps {
  items: NavItem[];
  currentPath: string;
  onNavigate: (path: string) => void;
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  home: Home,
  'check-square': CheckSquare,
  calendar: Calendar,
  timer: Timer,
  monitor: Monitor,
};

export function BottomNavigation({ items, currentPath, onNavigate }: BottomNavigationProps) {
  const { isAuthenticated } = useAuthStore();

  if (!isAuthenticated) return null;

  const isActive = (path: string) => {
    if (path === '/overview') return currentPath === '/overview';
    return currentPath.startsWith(path);
  };

  const getIcon = (name: string) => {
    const Icon = iconMap[name] || Home;
    return <Icon className="w-6 h-6" />;
  };

  return (
    <nav 
      className="fixed bottom-0 left-0 right-0 z-[var(--z-fixed)] bg-background/95 backdrop-blur-md border-t border-border safe-bottom"
      aria-label="Main navigation"
    >
      <div className="grid grid-cols-5">
        {items.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={() => onNavigate(item.path)}
            className={({ isActive: active }) => cn(
              'flex flex-col items-center justify-center gap-1 py-3 px-2 transition-colors',
              'min-h-[56px]', // Minimum touch target
              active
                ? 'text-accent-primary'
                : 'text-text-secondary'
            )}
            aria-current={isActive(item.path) ? 'page' : undefined}
            aria-label={item.label}
          >
            {getIcon(item.icon)}
            <span className={cn(
              'text-[10px] font-medium leading-none',
              'transition-colors duration-150'
            )}>
              {item.label}
            </span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}