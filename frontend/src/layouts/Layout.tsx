import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { cn } from '../utils/cn';
import { BottomNavigation } from '../components/layout/BottomNavigation';
import { Sidebar } from '../components/layout/Sidebar';
import { Header } from '../components/layout/Header';
import { useThemeStore } from '../stores/themeStore';
import { useAuthStore } from '../stores/authStore';

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { resolvedTheme } = useThemeStore();
  const { user, logout } = useAuthStore();
  const [isMobile, setIsMobile] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) setSidebarOpen(false);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const currentPath = location.pathname;

  const navigationItems = [
    { path: '/overview', label: 'Overview', icon: 'home' },
    { path: '/tasks', label: 'Tasks', icon: 'check-square' },
    { path: '/calendar', label: 'Calendar', icon: 'calendar' },
    { path: '/focus', label: 'Focus', icon: 'timer' },
    { path: '/pc-control', label: 'PC Control', icon: 'monitor' },
  ];

  const getPageTitle = () => {
    const item = navigationItems.find(i => currentPath.startsWith(i.path));
    return item?.label || 'DAYLINE';
  };

  return (
    <div className="min-h-screen bg-background text-text-primary transition-colors duration-200">
      {/* Mobile header */}
      {isMobile && (
        <Header 
          title={getPageTitle()} 
          onMenuClick={() => setSidebarOpen(true)}
          user={user}
          onLogout={logout}
        />
      )}

      <div className="flex">
        {/* Desktop sidebar */}
        {!isMobile && (
          <Sidebar
            items={navigationItems}
            currentPath={currentPath}
            onNavigate={(path) => navigate(path)}
            user={user}
            onLogout={logout}
          />
        )}

        {/* Main content */}
        <main className={cn(
          'flex-1 min-h-screen overflow-y-auto transition-all duration-200',
          !isMobile ? 'lg:pl-0' : 'pb-20' // Space for bottom nav on mobile
        )}>
          <div className="p-4 md:p-6 lg:p-8 safe-area-insets">
            <Outlet />
          </div>
          
          {/* Mobile bottom navigation */}
          {isMobile && (
            <BottomNavigation
              items={navigationItems}
              currentPath={currentPath}
              onNavigate={(path) => navigate(path)}
            />
          )}
        </main>

        {/* Mobile sidebar overlay */}
        {isMobile && sidebarOpen && (
          <div 
            className="fixed inset-0 z-[var(--z-modal-backdrop)] bg-black/50 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {isMobile && (
          <aside
            className={cn(
              'fixed inset-y-0 left-0 z-[var(--z-modal)] w-72 bg-surface border-r border-border',
              'transform transition-transform duration-200 ease-out',
              sidebarOpen ? 'translate-x-0' : '-translate-x-full'
            )}
            aria-label="Navigation"
          >
            <Sidebar
              items={navigationItems}
              currentPath={currentPath}
              onNavigate={(path) => {
                navigate(path);
                setSidebarOpen(false);
              }}
              user={user}
              onLogout={logout}
              isMobile={true}
              onClose={() => setSidebarOpen(false)}
            />
          </aside>
        )}
      </div>
    </div>
  );
}