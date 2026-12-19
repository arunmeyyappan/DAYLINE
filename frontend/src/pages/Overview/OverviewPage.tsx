import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { 
  Sun, Moon, CheckCircle, Circle, AlertCircle, Clock, 
  Calendar, Target, TrendingUp, Monitor, Bell, Settings,
  Plus, Play, Pause, Zap
} from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useThemeStore } from '../../stores/themeStore';
import { cn } from '../../utils/cn';
import { getGreeting, formatTime, formatDate, isOverdue, isDueToday } from '../../utils/date';
import { btn, btnPrimary, btnSecondary, btnGhost, btnSm, card, badge, badgePrimary, badgeSuccess, badgeWarning, badgeDanger, section, pageTitle, pageSubtitle, stack, cluster, animateIn } from '../../components/ui/styles';
import { Task, CalendarEvent, FocusSessionType, FocusState, PCStatus } from '@dayline/shared';

// Demo data
const demoTasks: Task[] = [
  { id: '1', userId: '1', title: 'Review pull request #234', status: 'pending', priority: 'high', dueDate: new Date(), tags: ['work'], projectId: '1', order: 0, source: 'local', reminders: [], createdAt: new Date(), updatedAt: new Date() },
  { id: '2', userId: '1', title: 'Write unit tests for auth module', status: 'in_progress', priority: 'medium', dueDate: new Date(), tags: ['work'], projectId: '1', order: 1, source: 'local', reminders: [], createdAt: new Date(), updatedAt: new Date() },
  { id: '3', userId: '1', title: 'Buy groceries', status: 'pending', priority: 'low', dueDate: new Date(Date.now() + 86400000), tags: ['personal'], order: 2, source: 'local', reminders: [], createdAt: new Date(), updatedAt: new Date() },
  { id: '4', userId: '1', title: 'Call dentist for appointment', status: 'pending', priority: 'urgent', dueDate: new Date(Date.now() - 3600000), tags: ['personal'], order: 3, source: 'local', reminders: [], createdAt: new Date(), updatedAt: new Date() },
  { id: '5', userId: '1', title: 'Read chapter 5 of System Design', status: 'completed', priority: 'medium', dueDate: new Date(), completedAt: new Date(), tags: ['learning'], order: 4, source: 'local', reminders: [], createdAt: new Date(), updatedAt: new Date() },
];

const demoEvents: CalendarEvent[] = [
  { id: '1', userId: '1', title: 'Team Standup', startTime: new Date(new Date().setHours(9, 0, 0, 0)), endTime: new Date(new Date().setHours(9, 30, 0, 0)), allDay: false, color: '#8B78F6', calendarId: '1', reminders: [], source: 'local', isCancelled: false, createdAt: new Date(), updatedAt: new Date() },
  { id: '2', userId: '1', title: 'Design Review', startTime: new Date(new Date().setHours(11, 0, 0, 0)), endTime: new Date(new Date().setHours(12, 0, 0, 0)), allDay: false, color: '#48B88A', calendarId: '1', reminders: [], source: 'local', isCancelled: false, createdAt: new Date(), updatedAt: new Date() },
  { id: '3', userId: '1', title: 'Lunch Break', startTime: new Date(new Date().setHours(13, 0, 0, 0)), endTime: new Date(new Date().setHours(14, 0, 0, 0)), allDay: false, color: '#E8A34D', calendarId: '1', reminders: [], source: 'local', isCancelled: false, createdAt: new Date(), updatedAt: new Date() },
  { id: '4', userId: '1', title: 'Project Planning', startTime: new Date(new Date().setHours(14, 30, 0, 0)), endTime: new Date(new Date().setHours(16, 0, 0, 0)), allDay: false, color: '#8B78F6', calendarId: '1', reminders: [], source: 'local', isCancelled: false, createdAt: new Date(), updatedAt: new Date() },
];

const demoFocusState: FocusState = {
  type: 'focus',
  status: 'completed',
  remainingMs: 0,
  elapsedMs: 25 * 60 * 1000,
  completedSessions: 3,
};

const demoPCStatus: PCStatus = {
  deviceId: 'pc-1',
  name: 'Arun\'s Desktop',
  isOnline: true,
  lastHeartbeat: new Date(),
  agentVersion: '1.0.0',
  capabilities: ['open_app', 'notify', 'system_info'],
  metrics: {
    timestamp: new Date(),
    cpu: { usage: 23, cores: 12, model: 'AMD Ryzen 9 7900X', speed: 4700 },
    memory: { total: 32 * 1024 ** 3, used: 14 * 1024 ** 3, free: 18 * 1024 ** 3, active: 12 * 1024 ** 3, available: 20 * 1024 ** 3, swapTotal: 0, swapUsed: 0 },
    disks: [{ device: 'C:', mount: 'C:\\', fstype: 'NTFS', total: 1000 * 1024 ** 3, used: 650 * 1024 ** 3, free: 350 * 1024 ** 3, usedPercent: 65 }],
    network: { interfaces: [{ name: 'Ethernet', ip4: '192.168.1.50', ip6: '', mac: '00:11:22:33:44:55', speed: 1000, rxBytes: 1024 ** 3, txBytes: 512 * 1024 ** 2, rxSec: 2 * 1024 ** 2, txSec: 512 * 1024 }] },
    os: { platform: 'win32', distro: 'Windows 11 Pro', release: '23H2', kernel: '10.0.22631', arch: 'x64', uptime: 86400 * 5, hostname: 'DESKTOP-ABC123' },
    processes: { total: 245, running: 3, sleeping: 242, topCpu: [], topMem: [] },
  },
};

const quickActions = [
  { id: 'add-task', label: 'Add Task', icon: Plus, action: () => {} },
  { id: 'start-focus', label: 'Start Focus', icon: Play, action: () => {}, primary: true },
  { id: 'add-note', label: 'Add Note', icon: Plus, action: () => {} },
  { id: 'open-calendar', label: 'Calendar', icon: Calendar, action: () => {} },
  { id: 'pc-status', label: 'PC Status', icon: Monitor, action: () => {} },
];

export function OverviewPage() {
  const { user } = useAuthStore();
  const { resolvedTheme } = useThemeStore();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [focusState, setFocusState] = useState<FocusState>(demoFocusState);
  const [pcStatus] = useState<PCStatus>(demoPCStatus);
  const [showQuickActions, setShowQuickActions] = useState(false);

  // Live clock
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  // Compute stats
  const pendingTasks = demoTasks.filter(t => t.status !== 'completed');
  const completedToday = demoTasks.filter(t => t.status === 'completed' && t.completedAt && isDueToday(t.completedAt)).length;
  const totalToday = demoTasks.filter(t => isDueToday(t.dueDate) || t.status === 'completed').length;
  const overdueCount = demoTasks.filter(t => t.dueDate && isOverdue(t.dueDate) && t.status !== 'completed').length;

  const nextEvent = demoEvents.find(e => e.startTime > currentTime);
  const currentEvent = demoEvents.find(e => e.startTime <= currentTime && e.endTime > currentTime);

  const todayFocusMinutes = 75; // demo
  const dailyGoalMinutes = 120;
  const focusProgress = Math.min(todayFocusMinutes / dailyGoalMinutes, 1);

  const greeting = getGreeting();

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <p className="text-body text-text-secondary">{greeting}, {user?.name || 'there'}.</p>
          <p className="text-heading-lg font-semibold text-text-primary mt-1">
            {formatDate(currentTime, true)}
          </p>
          <p className="text-body-sm text-text-secondary mt-0.5">Make today count.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className={cn(btn, btnGhost, btnSm)} aria-label="Notifications">
            <Bell className="w-5 h-5" />
          </button>
          <button className={cn(btn, btnGhost, btnSm)} aria-label="Settings">
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column - Primary Widgets */}
        <div className="lg:col-span-2 space-y-4">
          {/* Today's Progress */}
          <ProgressWidget 
            completed={completedToday} 
            total={totalToday} 
            overdue={overdueCount}
            pending={pendingTasks.length}
          />

          {/* Upcoming Event & Focus Timer Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <EventWidget event={nextEvent} currentEvent={currentEvent} />
            <FocusWidget 
              state={focusState} 
              onToggle={() => {
                setFocusState(prev => ({
                  ...prev,
                  status: prev.status === 'running' ? 'paused' : 'running',
                }));
              }}
            />
          </div>

          {/* PC Connection */}
          <PCConnectionWidget status={pcStatus} />

          {/* Today's Timeline */}
          <TimelineWidget events={demoEvents} currentTime={currentTime} />

          {/* Quick Actions */}
          <QuickActionsWidget actions={quickActions} />
        </div>

        {/* Right Column - Secondary Widgets */}
        <div className="space-y-4">
          {/* Daily Summary */}
          <DailySummaryWidget 
            focusMinutes={todayFocusMinutes}
            goalMinutes={dailyGoalMinutes}
            tasksCompleted={completedToday}
            sessionsCompleted={demoFocusState.completedSessions}
            streak={7}
          />

          {/* Weather / Motivation placeholder */}
          <MotivationWidget />
        </div>
      </div>
    </div>
  );
}

// ============================================
// Widget Components
// ============================================

function ProgressWidget({ completed, total, overdue, pending }: { completed: number; total: number; overdue: number; pending: number }) {
  const progress = total > 0 ? completed / total : 0;
  const percentage = Math.round(progress * 100);

  return (
    <div className={cn(card, 'p-6', animateIn)}>
      <div className="flex items-start justify-between mb-6">
        <div>
          <h3 className="text-heading-sm font-semibold text-text-primary">Today's Progress</h3>
          <p className="text-body-sm text-text-secondary mt-0.5">{total} tasks • {completed} done</p>
        </div>
        <div className="text-right">
          <p className="text-display-sm font-bold text-text-primary">{percentage}%</p>
          <p className="text-caption text-text-secondary">Productivity</p>
        </div>
      </div>

      {/* Circular Progress */}
      <div className="relative mx-auto mb-6" style={{ width: 120, height: 120 }}>
        <svg viewBox="0 0 120 120" className="w-full h-full transform -rotate-90">
          <circle
            cx="60"
            cy="60"
            r="50"
            fill="none"
            stroke="var(--color-border)"
            strokeWidth="8"
          />
          <circle
            cx="60"
            cy="60"
            r="50"
            fill="none"
            stroke="var(--color-accent-primary)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={314.16}
            strokeDashoffset={314.16 * (1 - progress)}
            className="transition-all duration-500 ease-out"
            style={{ filter: 'drop-shadow(0 2px 4px rgba(139, 120, 246, 0.3))' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <p className="text-display-sm font-bold text-text-primary">{completed}/{total}</p>
            <p className="text-caption text-text-secondary">completed</p>
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
        <StatItem label="Completed" value={completed} icon={CheckCircle} color="success" />
        <StatItem label="Pending" value={pending} icon={Circle} color="warning" />
        <StatItem label="Overdue" value={overdue} icon={AlertCircle} color="danger" />
      </div>
    </div>
  );
}

function StatItem({ label, value, icon: Icon, color }: { label: string; value: number; icon: React.ComponentType<{ className?: string }>; color: 'success' | 'warning' | 'danger' }) {
  const colorMap = {
    success: 'text-success',
    warning: 'text-warning',
    danger: 'text-danger',
  };
  return (
    <div className="text-center">
      <div className="flex items-center justify-center gap-1.5 mb-1">
        <Icon className={cn('w-4 h-4', colorMap[color])} />
        <span className={cn('text-heading-sm font-bold', colorMap[color])}>{value}</span>
      </div>
      <p className="text-caption text-text-secondary">{label}</p>
    </div>
  );
}

function EventWidget({ event, currentEvent }: { event?: CalendarEvent; currentEvent?: CalendarEvent }) {
  const displayEvent = currentEvent || event;
  const isCurrent = !!currentEvent;
  const timeUntil = displayEvent ? Math.max(0, Math.round((displayEvent.startTime.getTime() - Date.now()) / 60000)) : 0;

  return (
    <div className={cn(card, 'p-5', animateIn)}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-heading-sm font-semibold text-text-primary flex items-center gap-2">
          <Calendar className="w-5 h-5 text-accent-primary" />
          Next Event
        </h3>
        {isCurrent && (
          <span className={cn(badge, badgePrimary, 'animate-pulse-soft')}>Live</span>
        )}
      </div>

      {displayEvent ? (
        <div className="space-y-3">
          <p className="text-body font-medium text-text-primary">{displayEvent.title}</p>
          <div className="flex items-center gap-3 text-body-sm text-text-secondary">
            <span className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              {formatTime(displayEvent.startTime)} - {formatTime(displayEvent.endTime)}
            </span>
            {isCurrent && (
              <span className="flex items-center gap-1 text-accent-primary">
                <Zap className="w-4 h-4" />
                Ends in {Math.round((displayEvent.endTime.getTime() - Date.now()) / 60000)} min
              </span>
            )}
            {!isCurrent && timeUntil > 0 && (
              <span className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                In {timeUntil} min
              </span>
            )}
          </div>
          {displayEvent.location && (
            <p className="text-caption text-text-secondary flex items-center gap-1">
              📍 {displayEvent.location}
            </p>
          )}
        </div>
      ) : (
        <div className="text-center py-4 text-text-secondary">
          <Calendar className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p className="text-body-sm">No upcoming events</p>
          <p className="text-caption">Enjoy your free time!</p>
        </div>
      )}
    </div>
  );
}

function FocusWidget({ state, onToggle }: { state: FocusState; onToggle: () => void }) {
  const isRunning = state.status === 'running';
  const isPaused = state.status === 'paused';
  const progress = state.plannedEndTime 
    ? 1 - (state.remainingMs / (state.plannedEndTime.getTime() - (state.plannedEndTime.getTime() - state.elapsedMs - state.remainingMs)))
    : 0;

  const formatMs = (ms: number) => {
    const mins = Math.floor(ms / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const typeLabels: Record<FocusSessionType, string> = {
    focus: 'Focus',
    short_break: 'Short Break',
    long_break: 'Long Break',
  };

  const typeIcons: Record<FocusSessionType, React.ComponentType<{ className?: string }>> = {
    focus: Target,
    short_break: Sun,
    long_break: Moon,
  };

  const TypeIcon = typeIcons[state.type];

  return (
    <div className={cn(card, 'p-5', animateIn)}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-heading-sm font-semibold text-text-primary flex items-center gap-2">
          <TypeIcon className="w-5 h-5 text-accent-primary" />
          Focus Timer
        </h3>
        <span className={cn(badge, badgePrimary)}>{typeLabels[state.type]}</span>
      </div>

      {/* Timer Display */}
      <div className="relative mb-4">
        <svg viewBox="0 0 160 160" className="w-40 h-40 mx-auto transform -rotate-90">
          <circle
            cx="80"
            cy="80"
            r="70"
            fill="none"
            stroke="var(--color-border)"
            strokeWidth="8"
          />
          <circle
            cx="80"
            cy="80"
            r="70"
            fill="none"
            stroke="var(--color-accent-primary)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={439.8}
            strokeDashoffset={439.8 * (1 - Math.max(0, Math.min(1, progress)))}
            className="transition-all duration-300 ease-out"
            style={{ filter: 'drop-shadow(0 2px 8px rgba(139, 120, 246, 0.4))' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <p className="text-display-md font-mono font-bold text-text-primary tabular-nums">
              {formatMs(state.remainingMs || 0)}
            </p>
            <p className="text-caption text-text-secondary">{isRunning ? 'Running' : isPaused ? 'Paused' : 'Ready'}</p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3">
        <button
          onClick={onToggle}
          className={cn(btn, btnPrimary, 'px-6 py-2.5')}
          aria-label={isRunning ? 'Pause' : 'Start'}
        >
          {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          <span>{isRunning ? 'Pause' : 'Start'}</span>
        </button>
        <button className={cn(btn, btnGhost, btnIcon)} aria-label="Reset timer">
          <Clock className="w-5 h-5" />
        </button>
        <button className={cn(btn, btnGhost, btnIcon)} aria-label="Open Focus Room">
          <Target className="w-5 h-5" />
        </button>
      </div>

      {/* Session Count */}
      <p className="text-center text-caption text-text-secondary mt-3">
        {state.completedSessions} focus session{state.completedSessions !== 1 ? 's' : ''} completed today
      </p>
    </div>
  );
}

function PCConnectionWidget({ status }: { status: PCStatus }) {
  return (
    <div className={cn(card, 'p-5', animateIn)}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-heading-sm font-semibold text-text-primary flex items-center gap-2">
          <Monitor className="w-5 h-5 text-accent-primary" />
          Windows Connection
        </h3>
        <span className={cn(badge, status.isOnline ? badgeSuccess : badgeDanger)}>
          {status.isOnline ? 'Connected' : 'Disconnected'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <p className="text-caption text-text-secondary">Device</p>
          <p className="text-body font-medium text-text-primary">{status.name}</p>
        </div>
        <div>
          <p className="text-caption text-text-secondary">Last Sync</p>
          <p className="text-body font-medium text-text-primary">
            {formatDistanceToNow(status.lastHeartbeat, { addSuffix: true })}
          </p>
        </div>
        <div>
          <p className="text-caption text-text-secondary">CPU</p>
          <p className="text-body font-medium text-text-primary">
            {status.metrics?.cpu.usage || 0}%
          </p>
        </div>
        <div>
          <p className="text-caption text-text-secondary">Memory</p>
          <p className="text-body font-medium text-text-primary">
            {status.metrics ? Math.round((status.metrics.memory.used / status.metrics.memory.total) * 100) : 0}%
          </p>
        </div>
      </div>

      {status.metrics && (
        <div className="pt-4 border-t border-border">
          <div className="flex items-center justify-between mb-2">
            <p className="text-caption text-text-secondary">System Health</p>
            <span className={cn(badge, badgeSuccess)}>Healthy</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <MetricBar label="CPU" value={status.metrics.cpu.usage} color="accent-primary" />
            <MetricBar label="RAM" value={Math.round((status.metrics.memory.used / status.metrics.memory.total) * 100)} color="success" />
            <MetricBar label="Disk" value={status.metrics.disks[0]?.usedPercent || 0} color="warning" />
          </div>
        </div>
      )}
    </div>
  );
}

function MetricBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="text-center">
      <div className="relative h-16 mb-1">
        <svg viewBox="0 0 40 160" className="w-10 h-16 mx-auto transform -rotate-90">
          <circle cx="20" cy="80" r="18" fill="none" stroke="var(--color-border)" strokeWidth="6" />
          <circle
            cx="20"
            cy="80"
            r="18"
            fill="none"
            stroke={`var(--color-${color})`}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={113.1}
            strokeDashoffset={113.1 * (1 - value / 100)}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-body-sm font-bold text-text-primary">{value}%</span>
        </div>
      </div>
      <p className="text-caption text-text-secondary">{label}</p>
    </div>
  );
}

function TimelineWidget({ events, currentTime }: { events: CalendarEvent[]; currentTime: Date }) {
  const sortedEvents = [...events].sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  const upcomingEvents = sortedEvents.filter(e => e.endTime > currentTime).slice(0, 5);

  return (
    <div className={cn(card, 'p-5', animateIn)}>
      <h3 className="text-heading-sm font-semibold text-text-primary mb-4 flex items-center gap-2">
        <Clock className="w-5 h-5 text-accent-primary" />
        Today's Timeline
      </h3>

      {upcomingEvents.length === 0 ? (
        <div className="text-center py-6 text-text-secondary">
          <Clock className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p className="text-body-sm">No more events today</p>
          <p className="text-caption">Time for deep work!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {upcomingEvents.map((event, index) => {
            const isCurrent = event.startTime <= currentTime && event.endTime > currentTime;
            const isPast = event.endTime <= currentTime;
            return (
              <div
                key={event.id}
                className={cn(
                  'flex items-start gap-3 relative',
                  isCurrent && 'opacity-100',
                  isPast && 'opacity-50'
                )}
              >
                {/* Timeline line */}
                <div className="relative flex-shrink-0 w-6">
                  <div className={cn(
                    'absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2',
                    index < upcomingEvents.length - 1 ? 'bg-border' : 'bg-transparent'
                  )} />
                  <div className={cn(
                    'relative w-3 h-3 rounded-full border-2 flex-shrink-0',
                    isCurrent ? 'bg-accent-primary border-accent-primary animate-pulse-soft' :
                    isPast ? 'bg-success border-success' :
                    'bg-transparent border-border'
                  )} />
                </div>

                {/* Event content */}
                <div className="flex-1 min-w-0 pt-1">
                  <p className={cn(
                    'text-body font-medium truncate',
                    isCurrent ? 'text-text-primary' : 'text-text-secondary'
                  )}>
                    {event.title}
                  </p>
                  <div className="flex items-center gap-3 mt-0.5 text-caption text-text-secondary">
                    <span>{formatTime(event.startTime)} - {formatTime(event.endTime)}</span>
                    {event.location && <span>📍 {event.location}</span>}
                    {isCurrent && <span className="text-accent-primary font-medium">Happening now</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function QuickActionsWidget({ actions }: { actions: Array<{ id: string; label: string; icon: React.ComponentType<{ className?: string }>; action: () => void; primary?: boolean }> }) {
  return (
    <div className={cn(card, 'p-5', animateIn)}>
      <h3 className="text-heading-sm font-semibold text-text-primary mb-4">Quick Actions</h3>
      <div className="grid grid-cols-3 gap-3">
        {actions.map((action) => (
          <button
            key={action.id}
            onClick={action.action}
            className={cn(
              'flex flex-col items-center gap-2 p-4 rounded-lg transition-all',
              'border-2',
              action.primary 
                ? 'border-accent-primary bg-accent-primary/5 text-accent-primary hover:bg-accent-primary/10'
                : 'border-border text-text-secondary hover:border-accent-primary/50 hover:text-text-primary hover:bg-surface-secondary'
            )}
          >
            <action.icon className={cn('w-6 h-6', action.primary ? 'text-accent-primary' : 'text-text-secondary')} />
            <span className="text-body-sm font-medium">{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function DailySummaryWidget({ focusMinutes, goalMinutes, tasksCompleted, sessionsCompleted, streak }: { 
  focusMinutes: number; 
  goalMinutes: number; 
  tasksCompleted: number; 
  sessionsCompleted: number; 
  streak: number;
}) {
  const stats = [
    { label: 'Focus Time', value: `${focusMinutes}min`, target: `${goalMinutes}min`, icon: Target, color: 'accent-primary', progress: focusMinutes / goalMinutes },
    { label: 'Tasks Done', value: tasksCompleted.toString(), target: '—', icon: CheckCircle, color: 'success', progress: 1 },
    { label: 'Sessions', value: sessionsCompleted.toString(), target: '—', icon: Zap, color: 'warning', progress: 1 },
    { label: 'Streak', value: `${streak} days`, target: '—', icon: TrendingUp, color: 'danger', progress: 1 },
  ];

  return (
    <div className={cn(card, 'p-5', animateIn)}>
      <h3 className="text-heading-sm font-semibold text-text-primary mb-4">Daily Summary</h3>
      <div className="space-y-4">
        {stats.map((stat, index) => (
          <div key={stat.label} className="flex items-center gap-4">
            <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', `bg-${stat.color}/10`)}>
              <stat.icon className={cn('w-5 h-5', `text-${stat.color}`)} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-caption text-text-secondary">{stat.label}</p>
              <div className="flex items-center gap-2">
                <span className="text-body font-semibold text-text-primary">{stat.value}</span>
                {stat.target !== '—' && (
                  <span className="text-caption text-text-secondary">/ {stat.target}</span>
                )}
              </div>
              {stat.target !== '—' && (
                <div className="h-1.5 bg-surface-secondary rounded-full overflow-hidden mt-1">
                  <div 
                    className="h-full bg-accent-primary rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(stat.progress, 1) * 100}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MotivationWidget() {
  const quotes = [
    "The secret of getting ahead is getting started.",
    "Focus on being productive instead of busy.",
    "Small progress is still progress.",
    "Your future self will thank you for today's discipline.",
    "One task at a time. One day at a time.",
  ];
  const quote = quotes[Math.floor(Math.random() * quotes.length)];

  return (
    <div className={cn(card, 'p-5', animateIn)}>
      <div className="text-center">
        <Zap className="w-10 h-10 mx-auto mb-3 text-accent-primary/50" />
        <p className="text-body text-text-secondary italic">"{quote}"</p>
        <p className="text-caption text-text-secondary mt-2">— DAYLINE</p>
      </div>
    </div>
  );
}

// Import formatDistanceToNow
import { formatDistanceToNow } from 'date-fns';