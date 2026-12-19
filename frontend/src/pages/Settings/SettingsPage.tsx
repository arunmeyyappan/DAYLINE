import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { User, Bell, Moon, Sun, Monitor, Palette, Save, Loader2 } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useThemeStore } from '../../stores/themeStore';
import { cn } from '../../utils/cn';
import { btn, btnPrimary, btnSecondary, btnGhost, btnSm, btnIcon, input, label, card, badge, badgePrimary, badgeSuccess, badgeWarning, badgeDanger, badgeNeutral, section, pageTitle, pageSubtitle, cardTitle, cardSubtitle } from '../../components/ui/styles';
import { UserSettings } from '@dayline/shared';

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Please enter a valid email address'),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

const themeOptions = [
  { value: 'light' as const, label: 'Light', icon: Sun },
  { value: 'dark' as const, label: 'Dark', icon: Moon },
  { value: 'system' as const, label: 'System', icon: Monitor },
];

export function SettingsPage() {
  const { user, updateUser } = useAuthStore();
  const { theme, resolvedTheme, setTheme } = useThemeStore();
  const [activeTab, setActiveTab] = useState<'profile' | 'appearance' | 'notifications' | 'focus' | 'integrations'>('profile');
  const [isSaving, setIsSaving] = useState(false);

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
    },
  });

  const passwordForm = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const handleProfileSubmit = async (data: ProfileForm) => {
    setIsSaving(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 500));
      updateUser(data);
      toast.success('Profile updated');
    } catch {
      toast.error('Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordSubmit = async (data: PasswordForm) => {
    setIsSaving(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 500));
      toast.success('Password changed');
      passwordForm.reset();
    } catch {
      toast.error('Failed to change password');
    } finally {
      setIsSaving(false);
    }
  };

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme);
    toast.success(`Theme set to ${newTheme}`);
  };

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'focus', label: 'Focus', icon: Save },
    { id: 'integrations', label: 'Integrations', icon: Save },
  ];

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className={pageTitle}>Settings</h1>
        <p className={pageSubtitle}>Manage your DAYLINE preferences</p>
      </div>

      {/* Tab Navigation */}
      <div className={cn(card, 'overflow-hidden mb-6')}>
        <nav className="flex overflow-x-auto" aria-label="Settings sections">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={cn(
                  'flex items-center gap-2 px-4 py-3 text-body-sm font-medium transition-colors',
                  'whitespace-nowrap border-b-2',
                  isActive
                    ? 'border-accent-primary text-accent-primary bg-accent-primary/5'
                    : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-surface-secondary'
                )}
                role="tab"
                aria-selected={isActive}
                aria-controls={`panel-${tab.id}`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Panels */}
      <div role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
        {activeTab === 'profile' && <ProfileTab form={profileForm} onSubmit={handleProfileSubmit} isSaving={isSaving} />}
        {activeTab === 'appearance' && <AppearanceTab theme={theme} resolvedTheme={resolvedTheme} onThemeChange={handleThemeChange} />}
        {activeTab === 'notifications' && <NotificationsTab />}
        {activeTab === 'focus' && <FocusTab />}
        {activeTab === 'integrations' && <IntegrationsTab />}
      </div>
    </div>
  );
}

function ProfileTab({ form, onSubmit, isSaving }: { 
  form: ReturnType<typeof useForm<ProfileForm>>; 
  onSubmit: (data: ProfileForm) => void;
  isSaving: boolean;
}) {
  const { register, handleSubmit, formState: { errors } } = form;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className={cn(card, 'p-6 space-y-6')}>
      <div>
        <h2 className={cardTitle}>Profile</h2>
        <p className={cardSubtitle}>Update your personal information</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className={label}>Name</label>
          <input
            {...register('name')}
            id="name"
            type="text"
            className={input}
            aria-invalid={errors.name ? 'true' : 'false'}
          />
          {errors.name && <p className="mt-1 text-sm text-danger">{errors.name.message}</p>}
        </div>
        <div>
          <label htmlFor="email" className={label}>Email</label>
          <input
            {...register('email')}
            id="email"
            type="email"
            className={input}
            aria-invalid={errors.email ? 'true' : 'false'}
          />
          {errors.email && <p className="mt-1 text-sm text-danger">{errors.email.message}</p>}
        </div>
      </div>

      <div className="pt-4 border-t border-border">
        <h3 className="text-title font-medium mb-4">Change Password</h3>
        <PasswordChangeForm />
      </div>

      <div className="flex justify-end pt-4 border-t border-border">
        <button type="submit" disabled={isSaving} className={cn(btn, btnPrimary)}>
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
              Saving...
            </>
          ) : (
            'Save Changes'
          )}
        </button>
      </div>
    </form>
  );
}

function PasswordChangeForm() {
  const form = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const { register, handleSubmit, formState: { errors } } = form;

  const onSubmit = (data: PasswordForm) => {
    // Would call password change API
    console.log('Change password:', data);
    form.reset();
    toast.success('Password updated (demo)');
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label htmlFor="currentPassword" className={label}>Current Password</label>
        <input
          {...register('currentPassword')}
          id="currentPassword"
          type="password"
          className={input}
          aria-invalid={errors.currentPassword ? 'true' : 'false'}
        />
        {errors.currentPassword && <p className="mt-1 text-sm text-danger">{errors.currentPassword.message}</p>}
      </div>
      <div>
        <label htmlFor="newPassword" className={label}>New Password</label>
        <input
          {...register('newPassword')}
          id="newPassword"
          type="password"
          className={input}
          aria-invalid={errors.newPassword ? 'true' : 'false'}
        />
        {errors.newPassword && <p className="mt-1 text-sm text-danger">{errors.newPassword.message}</p>}
      </div>
      <div>
        <label htmlFor="confirmPassword" className={label}>Confirm New Password</label>
        <input
          {...register('confirmPassword')}
          id="confirmPassword"
          type="password"
          className={input}
          aria-invalid={errors.confirmPassword ? 'true' : 'false'}
        />
        {errors.confirmPassword && <p className="mt-1 text-sm text-danger">{errors.confirmPassword.message}</p>}
      </div>
      <button type="submit" className={cn(btn, btnSecondary)}>Update Password</button>
    </form>
  );
}

function AppearanceTab({ theme, resolvedTheme, onThemeChange }: { 
  theme: 'light' | 'dark' | 'system';
  resolvedTheme: 'light' | 'dark';
  onThemeChange: (theme: 'light' | 'dark' | 'system') => void;
}) {
  return (
    <div className={cn(card, 'p-6 space-y-6')}>
      <div>
        <h2 className={cardTitle}>Appearance</h2>
        <p className={cardSubtitle}>Customize how DAYLINE looks</p>
      </div>

      <div className="space-y-4">
        <div>
          <label className={label}>Theme</label>
          <div className="grid grid-cols-3 gap-3 mt-2">
            {themeOptions.map((option) => {
              const Icon = option.icon;
              const isActive = theme === option.value;
              return (
                <button
                  key={option.value}
                  onClick={() => onThemeChange(option.value)}
                  className={cn(
                    'relative p-4 rounded-lg border-2 transition-all',
                    'flex flex-col items-center gap-2',
                    isActive
                      ? 'border-accent-primary bg-accent-primary/5'
                      : 'border-border hover:border-accent-primary/50'
                  )}
                >
                  <div className={cn(
                    'w-12 h-12 rounded-xl flex items-center justify-center',
                    isActive ? 'bg-accent-primary/10' : 'bg-surface-secondary'
                  )}>
                    <Icon className={cn('w-6 h-6', isActive ? 'text-accent-primary' : 'text-text-secondary')} />
                  </div>
                  <span className={cn('text-body-sm font-medium', isActive ? 'text-accent-primary' : 'text-text-primary')}>
                    {option.label}
                  </span>
                  {isActive && (
                    <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-accent-primary flex items-center justify-center">
                      <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/></svg>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-caption text-text-secondary">
            Current: {resolvedTheme === 'dark' ? 'Dark' : 'Light'} mode
          </p>
        </div>

        <div className="pt-4 border-t border-border">
          <label className={label}>Accent Color</label>
          <p className="text-caption text-text-secondary mt-1">Coming soon - customize your accent color</p>
        </div>
      </div>
    </div>
  );
}

function NotificationsTab() {
  const [notifications, setNotifications] = useState<Record<string, boolean>>({
    enabled: true,
    taskReminders: true,
    calendarAlerts: true,
    focusComplete: true,
    pcAlerts: true,
  });

  const toggle = (key: string) => {
    setNotifications(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className={cn(card, 'p-6 space-y-6')}>
      <div>
        <h2 className={cardTitle}>Notifications</h2>
        <p className={cardSubtitle}>Choose what notifications you receive</p>
      </div>

      <div className="space-y-4">
        {[
          { key: 'enabled', label: 'Enable Notifications', description: 'Master toggle for all notifications' },
          { key: 'taskReminders', label: 'Task Reminders', description: 'Get reminded about upcoming and overdue tasks' },
          { key: 'calendarAlerts', label: 'Calendar Alerts', description: 'Notifications for upcoming events' },
          { key: 'focusComplete', label: 'Focus Session Complete', description: 'Alert when a focus session or break ends' },
          { key: 'pcAlerts', label: 'PC Status Alerts', description: 'Notifications when PC connects/disconnects or has issues' },
        ].map(({ key, label, description }) => (
          <div key={key} className="flex items-center justify-between py-3 border-b border-border/50 last:border-0">
            <div className="flex-1">
              <p className="text-body font-medium text-text-primary">{label}</p>
              <p className="text-caption text-text-secondary">{description}</p>
            </div>
            <button
              role="switch"
              aria-checked={notifications[key]}
              onClick={() => toggle(key)}
              className={cn(
                'relative w-11 h-6 rounded-full transition-colors',
                notifications[key] ? 'bg-accent-primary' : 'bg-surface-secondary'
              )}
              aria-label={label}
            >
              <span
                className={cn(
                  'absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform',
                  notifications[key] ? 'translate-x-5' : 'translate-x-0.5'
                )}
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function FocusTab() {
  const [settings, setSettings] = useState({
    defaultFocusDuration: 25,
    defaultShortBreak: 5,
    defaultLongBreak: 15,
    longBreakInterval: 4,
    autoStartBreaks: false,
    autoStartFocus: false,
    dailyGoalMinutes: 120,
    soundEnabled: true,
    soundVolume: 0.5,
  });

  return (
    <div className={cn(card, 'p-6 space-y-6')}>
      <div>
        <h2 className={cardTitle}>Focus Sessions</h2>
        <p className={cardSubtitle}>Configure your Pomodoro and focus preferences</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-3">
          <label className={label}>Default Focus Duration (minutes)</label>
          <input
            type="number"
            min="1"
            max="120"
            value={settings.defaultFocusDuration}
            onChange={e => setSettings(s => ({ ...s, defaultFocusDuration: parseInt(e.target.value) || 25 }))}
            className={input}
          />
        </div>
        <div>
          <label className={label}>Short Break (minutes)</label>
          <input
            type="number"
            min="1"
            max="60"
            value={settings.defaultShortBreak}
            onChange={e => setSettings(s => ({ ...s, defaultShortBreak: parseInt(e.target.value) || 5 }))}
            className={input}
          />
        </div>
        <div>
          <label className={label}>Long Break (minutes)</label>
          <input
            type="number"
            min="1"
            max="120"
            value={settings.defaultLongBreak}
            onChange={e => setSettings(s => ({ ...s, defaultLongBreak: parseInt(e.target.value) || 15 }))}
            className={input}
          />
        </div>
        <div>
          <label className={label}>Long Break After</label>
          <input
            type="number"
            min="2"
            max="10"
            value={settings.longBreakInterval}
            onChange={e => setSettings(s => ({ ...s, longBreakInterval: parseInt(e.target.value) || 4 }))}
            className={input}
          />
          <p className="mt-1 text-caption text-text-secondary">Focus sessions</p>
        </div>
        <div>
          <label className={label}>Daily Goal (minutes)</label>
          <input
            type="number"
            min="15"
            max="480"
            value={settings.dailyGoalMinutes}
            onChange={e => setSettings(s => ({ ...s, dailyGoalMinutes: parseInt(e.target.value) || 120 }))}
            className={input}
          />
        </div>
      </div>

      <div className="pt-4 border-t border-border space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-body font-medium text-text-primary">Auto-start breaks</p>
            <p className="text-caption text-text-secondary">Automatically start break after focus session</p>
          </div>
          <button
            role="switch"
            aria-checked={settings.autoStartBreaks}
            onClick={() => setSettings(s => ({ ...s, autoStartBreaks: !s.autoStartBreaks }))}
            className={cn('relative w-11 h-6 rounded-full transition-colors', settings.autoStartBreaks ? 'bg-accent-primary' : 'bg-surface-secondary')}
          >
            <span className={cn('absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform', settings.autoStartBreaks ? 'translate-x-5' : 'translate-x-0.5')} />
          </button>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-body font-medium text-text-primary">Auto-start focus</p>
            <p className="text-caption text-text-secondary">Automatically start next focus session after break</p>
          </div>
          <button
            role="switch"
            aria-checked={settings.autoStartFocus}
            onClick={() => setSettings(s => ({ ...s, autoStartFocus: !s.autoStartFocus }))}
            className={cn('relative w-11 h-6 rounded-full transition-colors', settings.autoStartFocus ? 'bg-accent-primary' : 'bg-surface-secondary')}
          >
            <span className={cn('absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform', settings.autoStartFocus ? 'translate-x-5' : 'translate-x-0.5')} />
          </button>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-body font-medium text-text-primary">Sound enabled</p>
            <p className="text-caption text-text-secondary">Play sounds for session start/end</p>
          </div>
          <button
            role="switch"
            aria-checked={settings.soundEnabled}
            onClick={() => setSettings(s => ({ ...s, soundEnabled: !s.soundEnabled }))}
            className={cn('relative w-11 h-6 rounded-full transition-colors', settings.soundEnabled ? 'bg-accent-primary' : 'bg-surface-secondary')}
          >
            <span className={cn('absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform', settings.soundEnabled ? 'translate-x-5' : 'translate-x-0.5')} />
          </button>
        </div>
        <div>
          <label className={label}>Sound Volume</label>
          <input
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={settings.soundVolume}
            onChange={e => setSettings(s => ({ ...s, soundVolume: parseFloat(e.target.value) }))}
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
}

function IntegrationsTab() {
  const integrations = [
    {
      id: 'google-calendar',
      name: 'Google Calendar',
      description: 'Sync your Google Calendar events',
      icon: 'calendar',
      connected: false,
    },
    {
      id: 'microsoft-todo',
      name: 'Microsoft To Do',
      description: 'Sync tasks with Microsoft To Do',
      icon: 'check-square',
      connected: false,
    },
  ];

  return (
    <div className={cn(card, 'p-6 space-y-6')}>
      <div>
        <h2 className={cardTitle}>Integrations</h2>
        <p className={cardSubtitle}>Connect external services to sync your data</p>
      </div>

      <div className="space-y-4">
        {integrations.map((integration) => (
          <div key={integration.id} className="flex items-center justify-between p-4 rounded-lg border border-border bg-surface-secondary/50">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-accent-primary/10 flex items-center justify-center">
                <svg className="w-6 h-6 text-accent-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <p className="text-body font-medium text-text-primary">{integration.name}</p>
                <p className="text-caption text-text-secondary">{integration.description}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className={cn(badge, integration.connected ? badgeSuccess : badgeNeutral)}>
                {integration.connected ? 'Connected' : 'Not connected'}
              </span>
              <button className={cn(btn, btnSecondary, btnSm)}>
                {integration.connected ? 'Disconnect' : 'Connect'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="pt-4 border-t border-border">
        <p className="text-caption text-text-secondary">
          <strong>Note:</strong> Integration setup requires backend configuration with OAuth credentials.
          See documentation for setup instructions.
        </p>
      </div>
    </div>
  );
}