import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Bell,
  BellRing,
  Camera,
  Check,
  Database,
  Download,
  FolderKanban,
  Globe,
  History,
  Info,
  KeyRound,
  Laptop,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sun,
  Timer,
  Trash2,
  Unlink,
  User,
  type LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { useThemeStore } from '../stores/themeStore';
import {
  useProjects,
  useUpdateSettings,
} from '../hooks/queries';
import { api, downloadFullDataExport, getErrorMessage, googleAuthErrorMessage, googleLinkUrl } from '../lib/api';
import {
  ACCENT_COLOR_OPTIONS,
  DEFAULT_WIDGETS,
  FONT_SCALE_OPTIONS,
  TIMEZONE_FALLBACKS,
  WIDGET_META,
  formatMinutes,
} from '../lib/constants';
import { addDaysKey, toDateKey } from '../lib/dates';
import { ensurePushSubscription, removePushSubscription } from '../lib/push';
import { cn } from '../lib/utils';
import type {
  AuthAuditEvent,
  AuthSessionInfo,
  CalendarEvent,
  DashboardWidgetPreference,
  FocusSession,
  FocusSettings,
  FocusStats,
  FontScale,
  Note,
  NotificationPreferences,
  Project,
  Settings,
  SettingsTheme,
  Task,
  TaskStats,
  TimeFormat,
  User as UserType,
} from '../types';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { Field, Input, Select, Switch } from '../components/ui/Form';
import { Dialog } from '../components/ui/Dialog';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Badge } from '../components/ui/Badge';
import { Skeleton } from '../components/ui/Skeleton';
import { CustomizeDashboardDialog } from '../components/dashboard/CustomizeDashboardDialog';
import { ProjectManagerDialog } from '../components/tasks/ProjectManagerDialog';

const APP_VERSION = '1.0.0';

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

interface SectionCardProps {
  id?: string;
  icon: LucideIcon;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

function SectionCard({ id, icon: Icon, title, description, children, footer, className }: SectionCardProps) {
  return (
    <section id={id} className={cn('card scroll-mt-24 p-5 sm:p-6', className)}>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-accent/10 text-accent">
          <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-ink">{title}</h2>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{description}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
      {footer ? (
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
          {footer}
        </div>
      ) : null}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Profile                                                                    */
/* -------------------------------------------------------------------------- */

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

function ProfileSection() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const queryClient = useQueryClient();

  const [name, setName] = useState(user?.name ?? '');
  const [timezone, setTimezone] = useState(user?.timezone ?? 'UTC');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarRemoving, setAvatarRemoving] = useState(false);

  const handleAvatarChosen = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset so selecting the same file again still fires onChange.
    event.target.value = '';
    if (!file || !user) return;

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      toast.error('Please choose a JPEG, PNG, WebP or GIF image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('That image is too large. Please choose one under 5 MB.');
      return;
    }

    setAvatarUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const result = await api.upload<{ avatarUrl: string | null }>(
        '/avatar/upload',
        formData,
      );
      setUser({ ...user, avatarUrl: result.avatarUrl });
      toast.success('Profile photo updated.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleAvatarRemove = async () => {
    if (!user?.avatarUrl || avatarRemoving) return;
    setAvatarRemoving(true);
    try {
      await api.delete<{ avatarUrl: null }>('/avatar');
      setUser({ ...user, avatarUrl: null });
      toast.success('Profile photo removed.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setAvatarRemoving(false);
    }
  };

  const detected = useMemo(() => detectTimezone(), []);
  const timezoneOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...(user?.timezone ? [user.timezone] : []),
          detected,
          ...TIMEZONE_FALLBACKS,
        ]),
      ),
    [user?.timezone, detected],
  );

  const dirty = Boolean(
    user && (name.trim() !== user.name || timezone !== user.timezone),
  );

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!user || saving) return;
    const nextErrors: Record<string, string> = {};
    const trimmed = name.trim();
    if (trimmed.length < 2) nextErrors.name = 'Your name needs at least 2 characters.';
    if (trimmed.length > 60) nextErrors.name = 'Keep your name under 60 characters.';
    if (!timezone) nextErrors.timezone = 'Pick a timezone.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const result = await api.patch<{ user: UserType }>('/auth/me', {
        name: trimmed,
        timezone,
      });
      setUser(result.user);
      setName(result.user.name);
      toast.success('Profile updated.');
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionCard
      id="profile"
      icon={User}
      title="Profile"
      description="Your name and timezone. The timezone decides when “today” starts for tasks, streaks and analytics."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Profile photo */}
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface2/30 p-4">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt="Your profile photo"
              referrerPolicy="no-referrer"
              className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-1 ring-line"
            />
          ) : (
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-accent/12 text-[20px] font-semibold text-accent">
              {user ? user.name.trim().charAt(0).toUpperCase() : '?'}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-ink">Profile photo</p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
              JPEG, PNG, WebP or GIF · up to 5 MB. Stored securely via Cloudinary and
              shown across DAYLINE.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <input
                ref={avatarInputRef}
                type="file"
                accept={ALLOWED_AVATAR_TYPES.join(',')}
                className="hidden"
                onChange={(event) => void handleAvatarChosen(event)}
              />
              <Button
                size="sm"
                variant="secondary"
                loading={avatarUploading}
                onClick={() => avatarInputRef.current?.click()}
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                {user?.avatarUrl ? 'Change photo' : 'Upload photo'}
              </Button>
              {user?.avatarUrl ? (
                <Button
                  size="sm"
                  variant="ghost"
                  loading={avatarRemoving}
                  onClick={() => void handleAvatarRemove()}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </Button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="settings-name" error={errors.name} required>
            <Input
              id="settings-name"
              value={name}
              maxLength={60}
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              onChange={(event) => {
                setName(event.target.value);
                if (errors.name) setErrors((previous) => ({ ...previous, name: '' }));
              }}
            />
          </Field>
          <Field
            label="Email address"
            htmlFor="settings-email"
            hint="Use Security & sign-in below to change your email address."
          >
            <Input id="settings-email" value={user?.email ?? ''} readOnly disabled />
          </Field>
        </div>

        <Field
          label="Timezone"
          htmlFor="settings-timezone"
          error={errors.timezone}
          hint={`Detected from this browser: ${detected}. Changes apply to future day boundaries and recalculate your daily views.`}
        >
          <div className="relative">
            <Globe
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Select
              id="settings-timezone"
              className="pl-10"
              value={timezone}
              aria-invalid={Boolean(errors.timezone)}
              onChange={(event) => setTimezone(event.target.value)}
            >
              {timezoneOptions.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                  {zone === detected ? ' (this browser)' : ''}
                </option>
              ))}
            </Select>
          </div>
        </Field>

        {user ? (
          <p className="text-[11.5px] text-muted">
            Member since {new Date(user.createdAt).toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2">
          {dirty ? (
            <span className="mr-auto text-[11.5px] font-medium text-warning">
              Unsaved changes
            </span>
          ) : null}
          <Button
            size="sm"
            variant="secondary"
            type="button"
            disabled={!dirty || saving}
            onClick={() => {
              setName(user?.name ?? '');
              setTimezone(user?.timezone ?? 'UTC');
              setErrors({});
            }}
          >
            Reset
          </Button>
          <Button size="sm" type="submit" loading={saving} disabled={!dirty}>
            Save profile
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Security & sign-in                                                         */
/* -------------------------------------------------------------------------- */

const AUDIT_LABELS: Record<string, string> = {
  register_request: 'Registration requested',
  register_verify: 'Registration verified',
  login_success: 'Signed in',
  login_failed: 'Failed sign-in attempt',
  logout: 'Signed out',
  otp_login_request: 'Sign-in code requested',
  otp_login_verify: 'Signed in with email code',
  password_reset_request: 'Password reset requested',
  password_reset: 'Password reset',
  password_change: 'Password changed',
  email_change_request: 'Email change requested',
  email_change: 'Email address changed',
  email_verify_request: 'Verification code requested',
  email_verify: 'Email verified',
  google_link: 'Google account linked',
  google_unlink: 'Google account unlinked',
  session_revoke: 'Session revoked',
  account_delete: 'Account deleted',
};

function formatDevice(userAgent: string): string {
  const value = userAgent.trim();
  if (!value) return 'Unknown device';
  return value.length > 80 ? `${value.slice(0, 77)}…` : value;
}

function SecuritySection() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const clear = useAuthStore((state) => state.clear);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [savingPassword, setSavingPassword] = useState(false);

  // Email change state
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [emailStep, setEmailStep] = useState<'idle' | 'confirm'>('idle');
  const [emailErrors, setEmailErrors] = useState<Record<string, string>>({});
  const [savingEmail, setSavingEmail] = useState(false);

  // Google + sessions + activity state
  const [googleWorking, setGoogleWorking] = useState(false);
  const [sessions, setSessions] = useState<AuthSessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionWorking, setSessionWorking] = useState<string | null>(null);
  const [events, setEvents] = useState<AuthAuditEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);

  const googleParam = new URLSearchParams(location.search).get('google');

  useEffect(() => {
    if (!googleParam) return;
    if (googleParam === 'linked') {
      toast.success('Google account linked.');
    } else {
      toast.error(
        googleParam === 'google_unavailable'
          ? 'Google Sign-In is not configured on this server yet.'
          : googleAuthErrorMessage(googleParam) ?? 'Google account linking could not be completed.',
      );
    }
  }, [googleParam]);

  const loadSessions = async () => {
    try {
      const result = await api.get<{ sessions: AuthSessionInfo[] }>('/auth/sessions');
      setSessions(result.sessions);
    } catch {
      // Keep the last known list if loading fails.
    } finally {
      setSessionsLoading(false);
    }
  };

  const loadActivity = async () => {
    try {
      const result = await api.get<{ events: AuthAuditEvent[] }>('/auth/activity', {
        limit: 10,
      });
      setEvents(result.events);
    } catch {
      // Activity is informational only.
    } finally {
      setEventsLoading(false);
    }
  };

  useEffect(() => {
    void loadSessions();
    void loadActivity();
  }, []);

  const handlePasswordSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (user?.hasPassword && !currentPassword) {
      nextErrors.currentPassword = 'Enter your current password.';
    }
    if (newPassword.length < 8) nextErrors.newPassword = 'Use at least 8 characters.';
    else if (newPassword.length > 72) nextErrors.newPassword = 'Use 72 characters or fewer.';
    if (confirmPassword !== newPassword) nextErrors.confirmPassword = 'Passwords do not match.';
    setPasswordErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSavingPassword(true);
    try {
      const result = await api.patch<{ user: UserType }>('/auth/password', {
        ...(user?.hasPassword ? { currentPassword } : {}),
        newPassword,
      });
      setUser(result.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordErrors({});
      toast.success(
        user?.hasPassword
          ? 'Password changed. Other devices have been signed out.'
          : 'Password set. You can now sign in with email and password.',
      );
      await loadSessions();
      await loadActivity();
    } catch (error) {
      setPasswordErrors({ form: getErrorMessage(error) });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRequestEmailChange = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!newEmail.trim()) nextErrors.newEmail = 'Enter your new email address.';
    else if (!/^\S+@\S+\.\S+$/.test(newEmail.trim())) {
      nextErrors.newEmail = 'Enter a valid email address.';
    }
    if (user?.hasPassword && !emailPassword) {
      nextErrors.password = 'Enter your password to confirm.';
    }
    setEmailErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSavingEmail(true);
    try {
      await api.post('/auth/email/change/request', {
        newEmail: newEmail.trim(),
        ...(user?.hasPassword ? { password: emailPassword } : {}),
      });
      setEmailStep('confirm');
      setEmailCode('');
      setEmailErrors({});
      toast.success(`Verification code sent to ${newEmail.trim()}.`);
      await loadActivity();
    } catch (error) {
      setEmailErrors({ form: getErrorMessage(error) });
    } finally {
      setSavingEmail(false);
    }
  };

  const handleConfirmEmailChange = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!emailCode.trim()) nextErrors.code = 'Enter the verification code.';
    setEmailErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSavingEmail(true);
    try {
      const result = await api.post<{ user: UserType }>('/auth/email/change/confirm', {
        newEmail: newEmail.trim(),
        code: emailCode.trim(),
      });
      setUser(result.user);
      setEmailStep('idle');
      setNewEmail('');
      setEmailCode('');
      setEmailPassword('');
      toast.success('Email address updated.');
      await loadActivity();
    } catch (error) {
      setEmailErrors({ form: getErrorMessage(error) });
    } finally {
      setSavingEmail(false);
    }
  };

  const handleUnlinkGoogle = async () => {
    if (googleWorking) return;
    setGoogleWorking(true);
    try {
      const result = await api.post<{ user: UserType }>('/auth/google/unlink');
      setUser(result.user);
      toast.success('Google account unlinked.');
      await loadActivity();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setGoogleWorking(false);
    }
  };

  const handleRevokeSession = async (session: AuthSessionInfo) => {
    if (sessionWorking) return;
    setSessionWorking(session.id);
    try {
      await api.delete(`/auth/sessions/${session.id}`);
      if (session.current) {
        clear();
        toast.success('Signed out of this device.');
        navigate('/login', { replace: true });
        return;
      }
      toast.success('Session revoked.');
      await loadSessions();
      await loadActivity();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSessionWorking(null);
    }
  };

  const handleRevokeOthers = async () => {
    if (sessionWorking) return;
    setSessionWorking('others');
    try {
      const result = await api.delete<{ revoked: number }>('/auth/sessions');
      toast.success(
        result.revoked > 0
          ? `Signed out ${result.revoked} other session${result.revoked === 1 ? '' : 's'}.`
          : 'No other active sessions.',
      );
      await loadSessions();
      await loadActivity();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSessionWorking(null);
    }
  };

  const otherSessionCount = sessions.filter((session) => !session.current).length;

  return (
    <SectionCard
      id="security"
      icon={ShieldCheck}
      title="Security & sign-in"
      description="Manage your password, email address, linked Google account, active sessions and recent sign-in activity."
    >
      <div className="space-y-6">
        {/* Password */}
        <form onSubmit={handlePasswordSubmit} noValidate className="space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-accent" aria-hidden="true" />
            <p className="text-[13px] font-semibold text-ink">
              {user?.hasPassword ? 'Change password' : 'Set a password'}
            </p>
          </div>
          {!user?.hasPassword ? (
            <p className="text-[11.5px] leading-relaxed text-muted">
              This account currently signs in with Google only. Set a password so you can still
              sign in without Google or unlink Google later.
            </p>
          ) : null}
          {passwordErrors.form ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-[12.5px] font-medium text-danger"
            >
              {passwordErrors.form}
            </div>
          ) : null}
          {user?.hasPassword ? (
            <Field
              label="Current password"
              htmlFor="security-current-password"
              error={passwordErrors.currentPassword}
            >
              <Input
                id="security-current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                aria-invalid={Boolean(passwordErrors.currentPassword)}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </Field>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="New password"
              htmlFor="security-new-password"
              error={passwordErrors.newPassword}
            >
              <Input
                id="security-new-password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={newPassword}
                aria-invalid={Boolean(passwordErrors.newPassword)}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </Field>
            <Field
              label="Confirm new password"
              htmlFor="security-confirm-password"
              error={passwordErrors.confirmPassword}
            >
              <Input
                id="security-confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                aria-invalid={Boolean(passwordErrors.confirmPassword)}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </Field>
          </div>
          <div className="flex justify-end">
            <Button size="sm" type="submit" loading={savingPassword}>
              {user?.hasPassword ? 'Update password' : 'Set password'}
            </Button>
          </div>
        </form>

        <div className="border-t border-line pt-5">
          <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
            <Mail className="h-4 w-4 text-accent" aria-hidden="true" />
            Email address
          </p>
          <p className="mt-1 text-[12px] text-muted">
            Current address: <span className="font-medium text-ink">{user?.email}</span>
          </p>
          {emailStep === 'idle' ? (
            <form onSubmit={handleRequestEmailChange} noValidate className="mt-3 space-y-3">
              {emailErrors.form ? (
                <div
                  role="alert"
                  className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-[12.5px] font-medium text-danger"
                >
                  {emailErrors.form}
                </div>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="New email address"
                  htmlFor="security-new-email"
                  error={emailErrors.newEmail}
                >
                  <Input
                    id="security-new-email"
                    type="email"
                    autoComplete="email"
                    placeholder="new@example.com"
                    value={newEmail}
                    aria-invalid={Boolean(emailErrors.newEmail)}
                    onChange={(event) => setNewEmail(event.target.value)}
                  />
                </Field>
                {user?.hasPassword ? (
                  <Field
                    label="Confirm with password"
                    htmlFor="security-email-password"
                    error={emailErrors.password}
                  >
                    <Input
                      id="security-email-password"
                      type="password"
                      autoComplete="current-password"
                      value={emailPassword}
                      aria-invalid={Boolean(emailErrors.password)}
                      onChange={(event) => setEmailPassword(event.target.value)}
                    />
                  </Field>
                ) : null}
              </div>
              <div className="flex justify-end">
                <Button size="sm" variant="secondary" type="submit" loading={savingEmail}>
                  Send verification code
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleConfirmEmailChange} noValidate className="mt-3 space-y-3">
              <p className="text-[12px] text-muted">
                Enter the code sent to <span className="font-medium text-ink">{newEmail.trim()}</span>.
              </p>
              {emailErrors.form ? (
                <div
                  role="alert"
                  className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-[12.5px] font-medium text-danger"
                >
                  {emailErrors.form}
                </div>
              ) : null}
              <Field
                label="Verification code"
                htmlFor="security-email-code"
                error={emailErrors.code}
              >
                <Input
                  id="security-email-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={emailCode}
                  aria-invalid={Boolean(emailErrors.code)}
                  onChange={(event) => setEmailCode(event.target.value)}
                />
              </Field>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  type="button"
                  onClick={() => {
                    setEmailStep('idle');
                    setEmailCode('');
                    setEmailErrors({});
                  }}
                >
                  Cancel
                </Button>
                <Button size="sm" type="submit" loading={savingEmail}>
                  Confirm new email
                </Button>
              </div>
            </form>
          )}
        </div>

        <div className="border-t border-line pt-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <Link2 className="h-4 w-4 text-accent" aria-hidden="true" />
                Google account
              </p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                {user?.hasGoogle
                  ? 'Google is linked. You can sign in with Google or your email and password.'
                  : 'Link the Google account with the same email address for one-click sign-in.'}
              </p>
            </div>
            {user?.hasGoogle ? (
              <Button
                size="sm"
                variant="secondary"
                loading={googleWorking}
                onClick={() => void handleUnlinkGoogle()}
                className="shrink-0"
              >
                <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                Unlink Google
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => window.location.assign(googleLinkUrl)}
                className="shrink-0"
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                Link Google
              </Button>
            )}
          </div>
        </div>

        <div className="border-t border-line pt-5">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
              <Laptop className="h-4 w-4 text-accent" aria-hidden="true" />
              Active sessions
            </p>
            {otherSessionCount > 0 ? (
              <Button
                size="sm"
                variant="ghost"
                loading={sessionWorking === 'others'}
                onClick={() => void handleRevokeOthers()}
              >
                Sign out others
              </Button>
            ) : null}
          </div>
          {sessionsLoading ? (
            <div className="mt-3 space-y-2" aria-hidden="true">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : sessions.length === 0 ? (
            <p className="mt-3 text-[12px] text-muted">No active sessions found.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {sessions.map((session) => (
                <li
                  key={session.id}
                  className="flex flex-col gap-2 rounded-2xl border border-line bg-surface2/25 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium text-ink">
                      <span className="truncate">{formatDevice(session.userAgent)}</span>
                      {session.current ? <Badge tone="success">This device</Badge> : null}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {session.ip ? `${session.ip} · ` : ''}
                      Last active {new Date(session.lastUsedAt).toLocaleString()}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={sessionWorking === session.id}
                    onClick={() => void handleRevokeSession(session)}
                    className="shrink-0 self-start sm:self-auto"
                  >
                    {session.current ? 'Sign out' : 'Revoke'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-line pt-5">
          <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
            <History className="h-4 w-4 text-accent" aria-hidden="true" />
            Recent sign-in activity
          </p>
          {eventsLoading ? (
            <Skeleton className="mt-3 h-16 w-full" />
          ) : events.length === 0 ? (
            <p className="mt-2 text-[12px] text-muted">No activity recorded yet.</p>
          ) : (
            <ul className="mt-3 space-y-1.5">
              {events.slice(0, 8).map((event) => (
                <li key={event.id} className="flex items-center justify-between gap-3 text-[12px]">
                  <span className={event.success ? 'text-ink' : 'text-danger'}>
                    {AUDIT_LABELS[event.action] ?? event.action}
                  </span>
                  <span className="shrink-0 text-[11.5px] text-muted">
                    {new Date(event.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </SectionCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Appearance                                                                 */
/* -------------------------------------------------------------------------- */

const THEME_CARDS: Array<{
  value: SettingsTheme;
  label: string;
  description: string;
  icon: LucideIcon;
  preview: { background: string; panel: string; accent: string; line: string };
}> = [
  {
    value: 'light',
    label: 'Light',
    description: 'Bright surfaces, crisp contrast.',
    icon: Sun,
    preview: { background: '#F5F5F7', panel: '#FFFFFF', accent: '#8B78F6', line: '#E8E8EF' },
  },
  {
    value: 'dark',
    label: 'Dark',
    description: 'Dim, low-glare evening focus.',
    icon: Moon,
    preview: { background: '#090B12', panel: '#141620', accent: '#A18AFF', line: '#272B3A' },
  },
  {
    value: 'system',
    label: 'System',
    description: 'Follows your device setting.',
    icon: Monitor,
    preview: { background: 'linear-gradient(90deg, #F5F5F7 50%, #090B12 50%)', panel: 'linear-gradient(90deg, #FFFFFF 50%, #141620 50%)', accent: '#8B78F6', line: 'rgba(128,128,140,0.35)' },
  },
  {
    value: 'sunrise',
    label: 'Sunrise',
    description: 'Bright like sun gradient.',
    icon: Sun,
    preview: { background: 'linear-gradient(135deg, #ff8c00 0%, #ffd200 100%)', panel: '#FFF8E1', accent: '#FF6B6B', line: '#FFEAA7' },
  },
  {
    value: 'ocean',
    label: 'Ocean',
    description: 'Cool blue waters, calm and steady.',
    icon: Moon,
    preview: { background: 'linear-gradient(135deg, #2c3e50 0%, #4ca1af 100%)', panel: '#E8F6FF', accent: '#17a2b8', line: '#AED6F1' },
  },
  {
    value: 'midnight',
    label: 'Midnight',
    description: 'Deep night sky, focus-oriented dark mode.',
    icon: Moon,
    preview: { background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)', panel: '#111111', accent: '#f5f5f5', line: '#4a4a4a' },
  },
];

function ThemePreview({ preview }: { preview: (typeof THEME_CARDS)[number]['preview'] }) {
  return (
    <div
      aria-hidden="true"
      className="relative mb-3 h-[62px] overflow-hidden rounded-xl border border-line p-2"
      style={{ background: preview.background }}
    >
      <div className="flex h-full gap-1.5">
        <div
          className="flex w-4 flex-col items-center gap-1 rounded-md py-1.5"
          style={{ background: preview.panel, border: `1px solid ${preview.line}` }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: preview.accent }} />
          <span className="h-1 w-1 rounded-full" style={{ background: preview.line }} />
          <span className="h-1 w-1 rounded-full" style={{ background: preview.line }} />
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-10 rounded-full" style={{ background: preview.line }} />
            <span
              className="ml-auto h-2.5 w-6 rounded-full"
              style={{ background: preview.accent }}
            />
          </div>
          <div
            className="flex flex-1 items-center gap-1.5 rounded-md px-1.5"
            style={{ background: preview.panel, border: `1px solid ${preview.line}` }}
          >
            <span
              className="h-4 w-4 rounded-full"
              style={{ border: `2px solid ${preview.accent}`, background: 'transparent' }}
            />
            <span className="flex flex-1 flex-col gap-1">
              <span className="h-1.5 w-3/4 rounded-full" style={{ background: preview.line }} />
              <span className="h-1.5 w-1/2 rounded-full" style={{ background: preview.line }} />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AppearanceSection() {
  const settings = useAuthStore((state) => state.settings);
  const themeMode = useThemeStore((state) => state.mode);
  const updateSettings = useUpdateSettings();
  const [themeSaving, setThemeSaving] = useState<SettingsTheme | null>(null);
  const [preferenceSaving, setPreferenceSaving] = useState(false);

  const selectTheme = async (mode: SettingsTheme) => {
    if (themeSaving) return;
    if (mode === themeMode && mode === settings?.theme) return;
    const previousMode = useThemeStore.getState().mode;
    useThemeStore.getState().setMode(mode);
    setThemeSaving(mode);
    try {
      await updateSettings.mutateAsync({ theme: mode });
      const label = THEME_CARDS.find((card) => card.value === mode)?.label ?? mode;
      toast.success(`${label} theme applied.`);
    } catch (error) {
      useThemeStore.getState().setMode(previousMode);
      toast.error(getErrorMessage(error));
    } finally {
      setThemeSaving(null);
    }
  };

  const savePreference = async (
    patch: { weekStartsOn?: 0 | 1; timeFormat?: TimeFormat },
    successMessage: string,
  ) => {
    setPreferenceSaving(true);
    try {
      await updateSettings.mutateAsync(patch);
      toast.success(successMessage);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setPreferenceSaving(false);
    }
  };

  const busy = themeSaving !== null || preferenceSaving;

  return (
    <SectionCard
      id="appearance"
      icon={Palette}
      title="Appearance & formatting"
      description="Theme, week start and clock format are saved to your account and synced across devices."
    >
      <div className="space-y-6">
        <div>
          <p className="label">Theme</p>
          <div
            role="radiogroup"
            aria-label="Theme"
            className="grid gap-3 sm:grid-cols-3"
          >
            {THEME_CARDS.map((card) => {
              const active = themeMode === card.value;
              const Icon = card.icon;
              return (
                <button
                  key={card.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={themeSaving !== null}
                  onClick={() => void selectTheme(card.value)}
                  className={cn(
                    'rounded-2xl border p-3 text-left transition-all duration-200 disabled:cursor-wait',
                    active
                      ? 'border-accent/60 bg-accent/[0.07] shadow-soft'
                      : 'border-line bg-surface2/25 hover:border-line-strong hover:bg-surface2/50',
                  )}
                >
                  <ThemePreview preview={card.preview} />
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                      <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                      {card.label}
                    </span>
                    {active ? (
                      <span className="grid h-5 w-5 place-items-center rounded-full bg-accent text-white dark:text-[#0d0b1a]">
                        {themeSaving === card.value ? (
                          <span className="h-2 w-2 animate-pulse rounded-full bg-current" />
                        ) : (
                          <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                        )}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">
                    {card.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="label" id="week-start-label">
              Week starts on
            </p>
            <SegmentedControl
              options={[
                { value: '1', label: 'Monday' },
                { value: '0', label: 'Sunday' },
              ]}
              value={String(settings?.weekStartsOn ?? 1)}
              onChange={(value) => {
                const next: 0 | 1 = value === '0' ? 0 : 1;
                if (next === settings?.weekStartsOn) return;
                void savePreference({ weekStartsOn: next }, 'Week start updated.');
              }}
              ariaLabel="Week starts on"
              disabled={busy}
              fill
            />
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
              Used by the calendar grid, weekly task stats and “This week” analytics.
            </p>
          </div>

          <div>
            <p className="label">Time format</p>
            <SegmentedControl
              options={[
                { value: '24h', label: '24-hour' },
                { value: '12h', label: '12-hour' },
              ]}
              value={settings?.timeFormat ?? '24h'}
              onChange={(value) => {
                const next = value as TimeFormat;
                if (next === settings?.timeFormat) return;
                void savePreference({ timeFormat: next }, 'Time format updated.');
              }}
              ariaLabel="Time format"
              disabled={busy}
              fill
            />
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
              Shown as {(settings?.timeFormat ?? '24h') === '12h' ? '2:30 PM' : '14:30'} across
              tasks, events, timeline and history.
            </p>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Appearance additions: Accent colour, Accessibility, Timezone auto-sync     */
/* -------------------------------------------------------------------------- */

function AppearanceAdditionsSection() {
  const settings = useAuthStore((state) => state.settings);
  const updateSettings = useUpdateSettings();
  const [saving, setSaving] = useState<keyof Settings | null>(null);

  const savePreference = async (
    patch: { accentColor?: Settings['accentColor']; timezoneAutoSync?: boolean; accessibility?: Partial<Settings['accessibility']> },
    successMessage: string,
  ) => {
    setSaving(Object.keys(patch)[0] as keyof Settings);
    try {
      await updateSettings.mutateAsync(patch);
      toast.success(successMessage);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(null);
    }
  };

  const busy = saving !== null;

  return (
    <SectionCard
      id="appearance-additions"
      icon={Palette}
      title="Accent, accessibility & timezone"
      description="Choose your accent colour, configure accessibility options and enable automatic timezone detection."
    >
      <div className="space-y-6">
        <div>
          <p className="label">Accent colour</p>
          <div className="grid gap-2 sm:grid-cols-4">
            {ACCENT_COLOR_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={settings?.accentColor === option.id}
                disabled={busy}
                onClick={() => {
                  if (settings?.accentColor === option.id) return;
                  void savePreference({ accentColor: option.id }, 'Accent colour updated.');
                }}
                className={cn(
                  'relative rounded-xl border p-2 transition-all duration-200 disabled:cursor-wait',
                  settings?.accentColor === option.id
                    ? 'border-accent/60 bg-accent/[0.07] shadow-soft'
                    : 'border-line bg-surface2/25 hover:border-line-strong hover:bg-surface2/50',
                )}
              >
                <span
                  className="h-8 w-full rounded-lg"
                  style={{ backgroundColor: option.swatch }}
                  aria-hidden="true"
                />
                {settings?.accentColor === option.id && (
                  <Check className="absolute top-1 right-1 h-4 w-4 text-white stroke-2" aria-hidden="true" />
                )}
                <span className="mt-1.5 block text-center text-[11.5px] font-medium text-ink">{option.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="label">Timezone auto-sync</p>
            <Switch
              checked={settings?.timezoneAutoSync ?? true}
              onCheckedChange={(checked) => {
                if (checked === settings?.timezoneAutoSync) return;
                void savePreference({ timezoneAutoSync: checked }, 'Timezone auto-sync updated.');
              }}
              label="Automatically detect and update my timezone"
              description="When enabled, DAYLINE will update your timezone when your browser's timezone changes."
              disabled={busy}
            />
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <p className="label">Reduced motion</p>
            <Switch
              checked={settings?.accessibility?.reducedMotion ?? false}
              onCheckedChange={(checked) => {
                if (checked === settings?.accessibility?.reducedMotion) return;
                void savePreference({ accessibility: { ...settings?.accessibility, reducedMotion: checked } }, 'Accessibility updated.');
              }}
              label="Reduce motion"
              description="Minimizes animations and transitions for users sensitive to motion."
              disabled={busy}
            />
          </div>
          <div>
            <p className="label">High contrast</p>
            <Switch
              checked={settings?.accessibility?.highContrast ?? false}
              onCheckedChange={(checked) => {
                if (checked === settings?.accessibility?.highContrast) return;
                void savePreference({ accessibility: { ...settings?.accessibility, highContrast: checked } }, 'Accessibility updated.');
              }}
              label="High contrast"
              description="Increases colour contrast for better visibility."
              disabled={busy}
            />
          </div>
          <div>
            <p className="label">Text size</p>
            <Select
              value={settings?.accessibility?.fontScale ?? 'md'}
              onChange={(e) => {
                const next = e.target.value as FontScale;
                if (next === settings?.accessibility?.fontScale) return;
                void savePreference({ accessibility: { ...settings?.accessibility, fontScale: next } }, 'Accessibility updated.');
              }}
              disabled={busy}
              className="w-full"
            >
              {FONT_SCALE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Focus defaults                                                             */
/* -------------------------------------------------------------------------- */

interface FocusFormState {
  focusMinutes: string;
  shortBreakMinutes: string;
  longBreakMinutes: string;
  longBreakInterval: string;
  dailyFocusGoalMinutes: string;
  weeklyFocusGoalMinutes: string;
  autoStartBreaks: boolean;
  idleDetection: boolean;
}

const FOCUS_DEFAULTS: FocusFormState = {
  focusMinutes: '25',
  shortBreakMinutes: '5',
  longBreakMinutes: '15',
  longBreakInterval: '4',
  dailyFocusGoalMinutes: '120',
  weeklyFocusGoalMinutes: '600',
  autoStartBreaks: false,
  idleDetection: true,
};

function focusFormFromSettings(settings: Settings | null): FocusFormState {
  if (!settings) return { ...FOCUS_DEFAULTS };
  return {
    focusMinutes: String(settings.focus.focusMinutes),
    shortBreakMinutes: String(settings.focus.shortBreakMinutes),
    longBreakMinutes: String(settings.focus.longBreakMinutes),
    longBreakInterval: String(settings.focus.longBreakInterval),
    dailyFocusGoalMinutes: String(settings.dailyFocusGoalMinutes),
    weeklyFocusGoalMinutes: String(settings.weeklyFocusGoalMinutes),
    autoStartBreaks: Boolean(settings.focus.autoStartBreaks),
    idleDetection: settings.focus.idleDetection !== false,
  };
}

function validateFocusForm(form: FocusFormState): Record<string, string> {
  const errors: Record<string, string> = {};
  const check = (
    key: 'focusMinutes' | 'shortBreakMinutes' | 'longBreakMinutes' | 'longBreakInterval' | 'dailyFocusGoalMinutes' | 'weeklyFocusGoalMinutes',
    min: number,
    max: number,
    lowMessage: string,
    highMessage: string,
  ) => {
    const value = Number(form[key]);
    if (form[key].trim() === '' || !Number.isFinite(value)) {
      errors[key] = 'Enter a number.';
    } else if (!Number.isInteger(value)) {
      errors[key] = 'Use whole minutes.';
    } else if (value < min) {
      errors[key] = lowMessage;
    } else if (value > max) {
      errors[key] = highMessage;
    }
  };
  check('focusMinutes', 1, 180, 'At least 1 minute.', 'At most 180 minutes.');
  check('shortBreakMinutes', 1, 60, 'At least 1 minute.', 'At most 60 minutes.');
  check('longBreakMinutes', 1, 120, 'At least 1 minute.', 'At most 120 minutes.');
  check('longBreakInterval', 2, 12, 'Choose at least 2 focus blocks.', 'Choose at most 12 focus blocks.');
  check(
    'dailyFocusGoalMinutes',
    15,
    720,
    'Set a goal of at least 15 minutes.',
    'Keep the goal at 720 minutes (12 hours) or less.',
  );
  check(
    'weeklyFocusGoalMinutes',
    60,
    5040,
    'Set a weekly goal of at least 60 minutes.',
    'Keep the weekly goal at 5040 minutes (84 hours) or less.',
  );
  return errors;
}

function FocusPreferencesSection() {
  const settings = useAuthStore((state) => state.settings);
  const updateSettings = useUpdateSettings();
  const [form, setForm] = useState<FocusFormState>(() => focusFormFromSettings(settings));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const saved = useMemo<FocusFormState>(() => focusFormFromSettings(settings), [settings]);
  const dirty = (Object.keys(saved) as Array<keyof FocusFormState>).some(
    (key) => form[key] !== saved[key],
  );

  const setField = <K extends keyof FocusFormState>(key: K, value: FocusFormState[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => {
      if (!(key in previous)) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    const nextErrors = validateFocusForm(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const focus: FocusSettings = {
      focusMinutes: Number(form.focusMinutes),
      shortBreakMinutes: Number(form.shortBreakMinutes),
      longBreakMinutes: Number(form.longBreakMinutes),
      longBreakInterval: Number(form.longBreakInterval),
      autoStartBreaks: form.autoStartBreaks,
      idleDetection: form.idleDetection,
    };
    try {
      await updateSettings.mutateAsync({
        focus,
        dailyFocusGoalMinutes: Number(form.dailyFocusGoalMinutes),
        weeklyFocusGoalMinutes: Number(form.weeklyFocusGoalMinutes),
      });
      toast.success('Focus preferences saved.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const numberInput = (
    key: 'focusMinutes' | 'shortBreakMinutes' | 'longBreakMinutes' | 'longBreakInterval' | 'dailyFocusGoalMinutes' | 'weeklyFocusGoalMinutes',
    id: string,
    label: string,
    hint: string,
  ) => (
    <Field label={label} htmlFor={id} error={errors[key]} hint={hint}>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        value={form[key]}
        aria-invalid={Boolean(errors[key])}
        onChange={(event) => setField(key, event.target.value)}
      />
    </Field>
  );

  return (
    <SectionCard
      id="focus-defaults"
      icon={Timer}
      title="Focus defaults"
      description="Starting durations for the Focus Room plus your daily and weekly goals, break automation and idle detection."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {numberInput('focusMinutes', 'settings-focus-minutes', 'Focus block (minutes)', '1–180 minutes.')}
          {numberInput('shortBreakMinutes', 'settings-short-break', 'Short break (minutes)', '1–60 minutes.')}
          {numberInput('longBreakMinutes', 'settings-long-break', 'Long break (minutes)', '1–120 minutes.')}
          {numberInput(
            'longBreakInterval',
            'settings-long-interval',
            'Long break every (focus blocks)',
            '2–12 focus blocks per cycle.',
          )}
        </div>
        <div className="rounded-2xl border border-line bg-surface2/30 p-4">
          {numberInput(
            'dailyFocusGoalMinutes',
            'settings-focus-goal',
            'Daily focus goal (minutes)',
            '15–720 minutes. Daily productivity blends 60% due-task completion with 40% progress toward this goal.',
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {[60, 90, 120, 180, 240].map((minutes) => (
              <button
                key={minutes}
                type="button"
                onClick={() => setField('dailyFocusGoalMinutes', String(minutes))}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                  form.dailyFocusGoalMinutes === String(minutes)
                    ? 'border-accent/50 bg-accent/10 text-accent'
                    : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
                )}
              >
                {formatMinutes(minutes)}
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-surface2/30 p-4">
          {numberInput(
            'weeklyFocusGoalMinutes',
            'settings-weekly-focus-goal',
            'Weekly focus goal (minutes)',
            '60–5040 minutes. Powers the weekly progress bar on the Focus Room.',
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {[300, 600, 900, 1200, 1800].map((minutes) => (
              <button
                key={minutes}
                type="button"
                onClick={() => setField('weeklyFocusGoalMinutes', String(minutes))}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                  form.weeklyFocusGoalMinutes === String(minutes)
                    ? 'border-accent/50 bg-accent/10 text-accent'
                    : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
                )}
              >
                {formatMinutes(minutes)} / week
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2.5">
          <div className="rounded-2xl border border-line bg-surface2/30 px-4 py-3.5">
            <Switch
              id="settings-auto-start-breaks"
              checked={form.autoStartBreaks}
              onCheckedChange={(checked) => setField('autoStartBreaks', checked)}
              label="Auto-start breaks"
              description="When a focus block completes, start the suggested short or long break automatically."
            />
          </div>
          <div className="rounded-2xl border border-line bg-surface2/30 px-4 py-3.5">
            <Switch
              id="settings-idle-detection"
              checked={form.idleDetection}
              onCheckedChange={(checked) => setField('idleDetection', checked)}
              label="Idle detection"
              description="Pause a running focus timer after 5 minutes with no keyboard or pointer activity while the tab stays visible."
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {dirty ? (
            <span className="mr-auto text-[11.5px] font-medium text-warning">Unsaved changes</span>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            type="button"
            disabled={updateSettings.isPending}
            onClick={() => {
              setForm({ ...FOCUS_DEFAULTS });
              setErrors({});
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Restore defaults
          </Button>
          <Button size="sm" type="submit" loading={updateSettings.isPending} disabled={!dirty}>
            Save focus defaults
          </Button>
        </div>
        <p className="text-[11.5px] leading-relaxed text-muted">
          Idle timers update immediately. An active session always keeps the duration it started
          with so progress is never recalculated mid-session.
        </p>
      </form>
    </SectionCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Notifications                                                              */
/* -------------------------------------------------------------------------- */

type PermissionState = NotificationPermission | 'unsupported';

function NotificationsSection() {
  const settings = useAuthStore((state) => state.settings);
  const updateSettings = useUpdateSettings();
  const [permission, setPermission] = useState<PermissionState>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );
  const [pendingKey, setPendingKey] = useState<keyof NotificationPreferences | null>(null);

  useEffect(() => {
    const refresh = () => {
      setPermission(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
    };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  const preferences: NotificationPreferences = settings?.notifications ?? {
    taskReminders: true,
    eventReminders: true,
    focusReminders: true,
    browserNotifications: false,
  };

  const toggle = async (key: keyof NotificationPreferences, value: boolean) => {
    if (!settings || pendingKey) return;

    if (key === 'browserNotifications' && value) {
      if (typeof Notification === 'undefined') {
        toast.error('Desktop notifications are not supported in this browser.');
        return;
      }
      let result: NotificationPermission = Notification.permission;
      if (result === 'default') {
        try {
          result = await Notification.requestPermission();
        } catch {
          result = Notification.permission;
        }
      }
      setPermission(result);
      if (result !== 'granted') {
        toast.error(
          result === 'denied'
            ? 'Notifications are blocked. Allow them in your browser site settings first.'
            : 'Browser permission was not granted, so desktop notifications stay off.',
        );
        return;
      }
    }

    setPendingKey(key);
    try {
      await updateSettings.mutateAsync({ notifications: { [key]: value } });
      if (key === 'browserNotifications') {
        if (value) {
          const subscription = await ensurePushSubscription();
          if (!subscription) {
            console.warn(
              '[push] Browser notifications enabled, but a Web Push subscription could not be registered. In-app browser notifications still work while DAYLINE is open.',
            );
          }
        } else {
          await removePushSubscription();
        }
      }
      toast.success(
        key === 'browserNotifications'
          ? value
            ? 'Desktop notifications enabled.'
            : 'Desktop notifications disabled.'
          : 'Notification preference saved.',
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setPendingKey(null);
    }
  };

  const sendTest = () => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      toast.error('Enable browser notifications first.');
      return;
    }
    try {
      new Notification('DAYLINE test notification', {
        body: 'Desktop notifications are working. Reminders will appear like this.',
      });
      toast.success('Test notification sent.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const rows: Array<{
    key: keyof NotificationPreferences;
    title: string;
    description: string;
  }> = [
    {
      key: 'taskReminders',
      title: 'Task reminders',
      description: 'In-app reminder when a task with a reminder time is due.',
    },
    {
      key: 'eventReminders',
      title: 'Event reminders',
      description: 'Alert before calendar events according to each event’s reminder setting.',
    },
    {
      key: 'focusReminders',
      title: 'Focus session alerts',
      description: 'Confirmations when a focus block or break completes, including recovery after a reload.',
    },
    {
      key: 'browserNotifications',
      title: 'Browser notifications',
      description: 'Show desktop notifications for enabled reminders, including Web Push when the tab is closed.',
    },
  ];

  const permissionBadge = (() => {
    if (permission === 'granted') return { label: 'Permission granted', tone: 'success' as const };
    if (permission === 'denied') return { label: 'Blocked in browser', tone: 'danger' as const };
    if (permission === 'unsupported') return { label: 'Not supported here', tone: 'outline' as const };
    return { label: 'Permission not requested yet', tone: 'neutral' as const };
  })();

  return (
    <SectionCard
      id="notifications"
      icon={Bell}
      title="Notifications & reminders"
      description="Reminders are checked while DAYLINE is open. After enabling Browser notifications, supported browsers can also receive enabled reminders through Web Push even when the tab is closed."
    >
      <div className="space-y-2.5">
        {rows.map((row) => {
          const checked = Boolean(preferences[row.key]);
          const isBrowserRow = row.key === 'browserNotifications';
          const disabled =
            pendingKey !== null ||
            (isBrowserRow &&
              (permission === 'unsupported' ||
                (permission === 'denied' && !checked) ||
                permission === 'default'));
          return (
            <div
              key={row.key}
              className="rounded-2xl border border-line bg-surface2/25 px-4 py-3.5"
            >
              <Switch
                id={`notif-${row.key}`}
                checked={checked}
                disabled={disabled}
                onCheckedChange={(value) => void toggle(row.key, value)}
                label={row.title}
                description={row.description}
              />
              {isBrowserRow ? (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-0">
                  <Badge tone={permissionBadge.tone}>{permissionBadge.label}</Badge>
                  {permission === 'default' ? (
                    <Button
                      size="sm"
                      variant="soft"
                      loading={pendingKey === 'browserNotifications'}
                      onClick={() => void toggle('browserNotifications', true)}
                    >
                      <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                      Request permission
                    </Button>
                  ) : null}
                  {permission === 'granted' && checked ? (
                    <Button size="sm" variant="secondary" onClick={sendTest}>
                      Send test notification
                    </Button>
                  ) : null}
                  {permission === 'denied' ? (
                    <span className="text-[11.5px] text-muted">
                      Allow notifications for this site in your browser settings, then reload.
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      <p className="mt-4 flex items-start gap-2 text-[11.5px] leading-relaxed text-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Browser notifications always require your explicit permission and the preference above.
        If permission is not granted, reminders still appear as in-app toasts.
      </p>
    </SectionCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Dashboard & projects                                                       */
/* -------------------------------------------------------------------------- */

function DashboardSection() {
  const settings = useAuthStore((state) => state.settings);
  const [open, setOpen] = useState(false);

  const saved: DashboardWidgetPreference[] =
    settings?.dashboardWidgets && settings.dashboardWidgets.length > 0
      ? settings.dashboardWidgets
      : DEFAULT_WIDGETS;
  const ordered = [...saved].sort((a, b) => a.order - b.order);
  const visible = ordered.filter((widget) => widget.visible);
  const hidden = ordered.filter((widget) => !widget.visible);

  return (
    <SectionCard
      icon={LayoutGrid}
      title="Overview layout"
      description="Show, hide and reorder the widgets on your dashboard. Saved to your account."
    >
      <div className="rounded-2xl border border-line bg-surface2/30 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="tnum text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink">
            {visible.length}
            <span className="text-[14px] font-medium text-muted"> / {ordered.length}</span>
          </p>
          <span className="text-[12px] font-medium text-muted">widgets visible</span>
        </div>
        <ol className="mt-3 space-y-1.5">
          {ordered.map((widget, index) => {
            const meta = WIDGET_META[widget.id];
            if (!meta) return null;
            return (
              <li
                key={widget.id}
                className={cn(
                  'flex items-center gap-2 text-[12.5px]',
                  widget.visible ? 'text-ink' : 'text-muted/70',
                )}
              >
                <span className="tnum w-4 shrink-0 text-[10.5px] text-muted">
                  {index + 1}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-1.5 w-1.5 shrink-0 rounded-full',
                    widget.visible ? 'bg-accent' : 'bg-muted/30',
                  )}
                />
                <span className="truncate">{meta.label}</span>
                {!widget.visible ? (
                  <span className="ml-auto shrink-0 text-[10.5px] text-muted">Hidden</span>
                ) : null}
              </li>
            );
          })}
        </ol>
        {hidden.length > 0 ? (
          <p className="mt-3 text-[11.5px] text-muted">
            {hidden.length} widget{hidden.length === 1 ? '' : 's'} hidden from your Overview.
          </p>
        ) : (
          <p className="mt-3 text-[11.5px] text-muted">All widgets are visible.</p>
        )}
      </div>
      <Button
        className="mt-4 w-full"
        variant="secondary"
        onClick={() => setOpen(true)}
      >
        <LayoutGrid className="h-4 w-4" aria-hidden="true" />
        Customize dashboard
      </Button>
      <CustomizeDashboardDialog open={open} onClose={() => setOpen(false)} />
    </SectionCard>
  );
}

function ProjectsSection() {
  const [open, setOpen] = useState(false);
  const { data: projects = [], isLoading, isError, refetch } = useProjects();

  const pending = projects.reduce((sum, project) => sum + project.pendingCount, 0);
  const completed = projects.reduce((sum, project) => sum + project.completedCount, 0);

  return (
    <SectionCard
      icon={FolderKanban}
      title="Projects"
      description="Group related tasks into colour-coded projects. Deleting a project keeps its tasks."
    >
      {isLoading ? (
        <div className="space-y-2" aria-hidden="true">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-3 w-44" />
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3">
          <p className="text-[12.5px] font-medium text-danger">Projects couldn’t load.</p>
          <Button
            size="sm"
            variant="secondary"
            className="mt-2"
            onClick={() => void refetch()}
          >
            Try again
          </Button>
        </div>
      ) : projects.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-4 py-4 text-[12.5px] leading-relaxed text-muted">
          No projects yet. Create one to group tasks like “Website redesign” or “Coursework”
          and filter your task list by project.
        </p>
      ) : (
        <div>
          <p className="tnum text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink">
            {projects.length}
            <span className="ml-1.5 text-[13px] font-medium text-muted">
              project{projects.length === 1 ? '' : 's'}
            </span>
          </p>
          <p className="mt-1.5 text-[12px] text-muted">
            {pending} pending task{pending === 1 ? '' : 's'} · {completed} completed
          </p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {projects.slice(0, 6).map((project) => (
              <li key={project.id}>
                <Badge tone="outline" dotColor={project.color}>
                  {project.name}
                </Badge>
              </li>
            ))}
            {projects.length > 6 ? (
              <li className="text-[11.5px] leading-5 text-muted">+{projects.length - 6} more</li>
            ) : null}
          </ul>
        </div>
      )}
      <Button className="mt-4 w-full" variant="secondary" onClick={() => setOpen(true)}>
        <FolderKanban className="h-4 w-4" aria-hidden="true" />
        Manage projects
      </Button>
      <ProjectManagerDialog open={open} onClose={() => setOpen(false)} />
    </SectionCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Data export                                                                */
/* -------------------------------------------------------------------------- */

interface ExportData {
  app: string;
  version: string;
  exportedAt: string;
  about: string;
  account: UserType | null;
  settings: Settings | null;
  projects: Project[];
  tasks: Task[];
  events: CalendarEvent[];
  focusSessions: FocusSession[];
  notes: Note[];
  analytics: unknown;
  taskStats: TaskStats | null;
  focusStats: FocusStats | null;
}

async function collectPages<T>(
  path: string,
  key: string,
  params: Record<string, unknown> = {},
): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; page <= 100; page += 1) {
    const result = await api.get<Record<string, unknown>>(path, {
      ...params,
      page,
      limit: 100,
    });
    const batch = (result[key] as T[] | undefined) ?? [];
    all.push(...batch);
    const pagination = result.pagination as { pages?: number } | undefined;
    const pages = pagination?.pages ?? 1;
    if (batch.length === 0 || page >= pages) break;
  }
  return all;
}

function DataSection() {
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const today = toDateKey(new Date());
      const eventFrom = addDaysKey(today, -730);
      const eventTo = addDaysKey(today, 365);
      const analyticsFrom = addDaysKey(today, -364);

      const [
        me,
        projectsRes,
        tasks,
        eventsRes,
        focusSessions,
        notes,
        analytics,
        taskStats,
        focusStats,
      ] = await Promise.all([
        api.get<{ user: UserType; settings: Settings }>('/auth/me'),
        api.get<{ projects: Project[] }>('/projects'),
        collectPages<Task>('/tasks', 'items', { view: 'all', today }),
        api.get<{ events: CalendarEvent[] }>('/events', { from: eventFrom, to: eventTo }),
        collectPages<FocusSession>('/focus/sessions', 'items'),
        collectPages<Note>('/notes', 'items'),
        api.get<unknown>('/analytics/overview', { from: analyticsFrom, to: today }),
        api.get<TaskStats>('/tasks/stats', { today }),
        api.get<FocusStats>('/focus/stats', { today }),
      ]);

      const payload: ExportData = {
        app: 'DAYLINE',
        version: APP_VERSION,
        exportedAt: new Date().toISOString(),
        about:
          'Personal data export from DAYLINE. Contains your account profile, preferences and everything you have recorded.',
        account: me.user,
        settings: me.settings,
        projects: projectsRes.projects,
        tasks,
        events: eventsRes.events,
        focusSessions,
        notes,
        analytics,
        taskStats,
        focusStats,
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `dayline-export-${today}.json`;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('Your data export was downloaded.');
    } catch (error) {
      toast.error(`Export failed: ${getErrorMessage(error)}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <SectionCard
      icon={Database}
      title="Your data"
      description="Download a complete copy of your DAYLINE data as a structured JSON file."
    >
      <p className="text-[12.5px] leading-relaxed text-muted">
        The export includes your profile, preferences, projects, tasks, events, focus sessions,
        notes and computed analytics. Keep it private — it contains everything you have recorded.
      </p>
      <Button
        className="mt-4 w-full"
        variant="secondary"
        loading={exporting}
        onClick={() => void handleExport()}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        {exporting ? 'Preparing export…' : 'Export data as JSON'}
      </Button>
      <Button
        className="mt-2 w-full"
        variant="ghost"
        onClick={async () => {
          try {
            const blob = await downloadFullDataExport();
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = 'dayline-data-export.json';
            anchor.style.display = 'none';
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
            toast.success('Full data export downloaded.');
          } catch (error) {
            toast.error(`Export failed: ${getErrorMessage(error)}`);
          }
        }}
      >
        <Database className="h-4 w-4" aria-hidden="true" />
        Full server-side export (JSON)
      </Button>
      <p className="mt-2 text-center text-[11px] text-muted/80">
        Processed on demand from your account data — nothing is emailed or stored elsewhere.
      </p>
    </SectionCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Account (logout + delete)                                                  */
/* -------------------------------------------------------------------------- */

function AccountSection() {
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);

  const [loggingOut, setLoggingOut] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [deleting, setDeleting] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await logout();
    toast.success('Signed out of DAYLINE.');
    navigate('/login', { replace: true });
  };

  const openDelete = () => {
    setPassword('');
    setPasswordError(undefined);
    // Google-only accounts have no password; the authenticated session is the
    // confirmation, so they skip straight to the final confirmation dialog.
    if (user?.hasPassword) {
      setPasswordOpen(true);
    } else {
      setConfirmOpen(true);
    }
  };

  const handlePasswordSubmit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!password) {
      setPasswordError('Enter your password to continue.');
      return;
    }
    setPasswordError(undefined);
    setPasswordOpen(false);
    setConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (deleting) return;
    if (user?.hasPassword && !password) {
      setPasswordError('Enter your password to continue.');
      return;
    }
    setDeleting(true);
    try {
      await api.delete('/auth/me', user?.hasPassword ? { password } : undefined);
      setConfirmOpen(false);
      setPassword('');
      toast.success('Your account and all of its data have been deleted.');
      useAuthStore.getState().clear();
      navigate('/login', { replace: true });
    } catch (error) {
      setConfirmOpen(false);
      const message = getErrorMessage(error);
      toast.error(message);
      if (user?.hasPassword) {
        setPasswordError(message);
        setPasswordOpen(true);
        window.setTimeout(() => passwordInputRef.current?.focus(), 80);
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <SectionCard
        icon={Lock}
        title="Account & session"
        description="Sign out on this device, or permanently delete your account and its data."
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface2/30 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-ink">
                {user?.name ?? 'Signed in'}
              </p>
              <p className="truncate text-[12px] text-muted">{user?.email}</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={loggingOut}
              onClick={() => void handleLogout()}
              className="shrink-0"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </div>

          <div className="rounded-2xl border border-danger/25 bg-danger/[0.06] p-4">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-danger">
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete account
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
              Permanently removes your account along with every project, task, event, focus
              session, note and preference. This cannot be undone.
            </p>
            <Button
              variant="danger-ghost"
              size="sm"
              className="mt-3"
              onClick={openDelete}
            >
              Delete my account…
            </Button>
          </div>
        </div>
      </SectionCard>

      <Dialog
        open={passwordOpen}
        onClose={() => {
          if (deleting) return;
          setPasswordOpen(false);
          setPassword('');
          setPasswordError(undefined);
        }}
        title="Delete your account"
        description="For your security, confirm your password before we show the final confirmation."
        icon={<Trash2 className="h-5 w-5" />}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={deleting}
              onClick={() => {
                setPasswordOpen(false);
                setPassword('');
                setPasswordError(undefined);
              }}
            >
              Cancel
            </Button>
            <Button variant="danger" onClick={() => handlePasswordSubmit()}>
              Continue
            </Button>
          </>
        }
      >
        <form onSubmit={handlePasswordSubmit} noValidate className="space-y-3 pt-1">
          <Field
            label="Current password"
            htmlFor="delete-account-password"
            error={passwordError}
            hint="This is the password you use to sign in to DAYLINE."
          >
            <Input
              ref={passwordInputRef}
              id="delete-account-password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              aria-invalid={Boolean(passwordError)}
              onChange={(event) => {
                setPassword(event.target.value);
                if (passwordError) setPasswordError(undefined);
              }}
            />
          </Field>
          <p className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger/10 px-3 py-2.5 text-[12px] leading-relaxed text-danger">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Deleting your account is permanent. Export your data first if you want a copy.
          </p>
        </form>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => {
          if (deleting) return;
          setConfirmOpen(false);
          setPassword('');
        }}
        onConfirm={() => void handleConfirmDelete()}
        title="Permanently delete your account?"
        description="Every project, task, calendar event, focus session, note and preference in this account will be erased immediately. This cannot be undone."
        confirmLabel="Delete everything"
        cancelLabel="Keep my account"
        loading={deleting}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* About                                                                      */
/* -------------------------------------------------------------------------- */

function AboutSection() {
  const updateSettings = useUpdateSettings();

  return (
    <SectionCard
      icon={Info}
      title="About DAYLINE"
      description={`Version ${APP_VERSION} · a standalone personal productivity workspace.`}
    >
      <div className="space-y-3.5 text-[12.5px] leading-relaxed text-muted">
        <p>
          DAYLINE brings your tasks, calendar, focus timer, notes and analytics into one calm
          place. It is a self-contained web app — no desktop agents, no browser extensions and
          no third-party tracking.
        </p>
        <ul className="space-y-2">
          <li className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            <span>
              <span className="font-medium text-ink">Private by design.</span> Your session is
              kept in a secure httpOnly cookie; every API request is scoped to your account.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Timer className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span>
              <span className="font-medium text-ink">Reliable focus timer.</span> Sessions are
              stored with real timestamps, so reloading, switching tabs or sleeping your device
              never loses progress or creates duplicates.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <span>
              <span className="font-medium text-ink">Real data only.</span> Analytics and
              summaries are computed from the tasks, events and focus sessions you actually
              recorded — empty periods stay empty.
            </span>
          </li>
        </ul>
        <p className="text-[11.5px] text-muted/80">
          Built with React, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack Query,
          Recharts and an Express + MongoDB API. Ambience sounds are generated locally with the
          Web Audio API.
        </p>
        <Button
          variant="secondary"
          size="sm"
          loading={updateSettings.isPending}
          onClick={() =>
            updateSettings.mutate(
              { onboardingCompleted: false },
              {
                onSuccess: () =>
                  toast.success('Product tour restarted — enjoy the tour!'),
              },
            )
          }
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Replay product tour
        </Button>
      </div>
    </SectionCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function SettingsPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Settings"
        title="Make DAYLINE Yours"
        subtitle="Manage your profile, appearance, focus defaults, reminders and account. Every change is saved to your account."
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <ProfileSection />
          <SecuritySection />
          <AppearanceSection />
          <AppearanceAdditionsSection />
          <FocusPreferencesSection />
          <NotificationsSection />
        </div>

        <div className="min-w-0 space-y-5">
          <DashboardSection />
          <ProjectsSection />
          <DataSection />
          <AccountSection />
          <AboutSection />

          <div className="rounded-2xl border border-line bg-surface2/30 px-4 py-3.5">
            <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-muted">
              <span className="mt-0.5 shrink-0">
                <Badge tone="outline">Tip</Badge>
              </span>
              <span>
                Quick theme switching is also available from the header on any page. Widgets
                on the Overview can be shown, hidden and reordered from “Overview layout”.
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
