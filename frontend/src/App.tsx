import { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './stores/authStore';
import { useThemeStore } from './stores/themeStore';
import { Layout } from './layouts/Layout';
import { LoadingScreen } from './components/ui/LoadingScreen';

// Lazy load pages for code splitting
const OverviewPage = lazy(() => import('./pages/Overview/OverviewPage').then(m => ({ default: m.OverviewPage })));
const TasksPage = lazy(() => import('./pages/Tasks/TasksPage').then(m => ({ default: m.TasksPage })));
const CalendarPage = lazy(() => import('./pages/Calendar/CalendarPage').then(m => ({ default: m.CalendarPage })));
const FocusPage = lazy(() => import('./pages/Focus/FocusPage').then(m => ({ default: m.FocusPage })));
const PCControlPage = lazy(() => import('./pages/PCControl/PCControlPage').then(m => ({ default: m.PCControlPage })));
const SettingsPage = lazy(() => import('./pages/Settings/SettingsPage').then(m => ({ default: m.SettingsPage })));
const LoginPage = lazy(() => import('./pages/Auth/LoginPage').then(m => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/Auth/RegisterPage').then(m => ({ default: m.RegisterPage })));

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore();
  
  if (isLoading) {
    return <LoadingScreen message="Restoring session..." />;
  }
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  
  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore();
  
  if (isLoading) {
    return <LoadingScreen message="Checking session..." />;
  }
  
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route element={<PublicRoute><LoginPage /></PublicRoute>}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      
      {/* Protected routes */}
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="/" element={<Navigate to="/overview" replace />} />
        <Route path="/overview" element={<OverviewPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/focus" element={<FocusPage />} />
        <Route path="/pc-control" element={<PCControlPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      
      {/* 404 */}
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
  );
}

function App() {
  const { initialize } = useThemeStore();
  
  // Initialize theme on mount
  // Using a key to force re-render after theme initialization
  const [themeReady, setThemeReady] = React.useState(false);
  
  React.useEffect(() => {
    initialize();
    setThemeReady(true);
  }, [initialize]);
  
  if (!themeReady) {
    return <LoadingScreen message="Initializing..." />;
  }
  
  return (
    <Suspense fallback={<LoadingScreen message="Loading..." />}>
      <AppRoutes />
    </Suspense>
  );
}

export default App;