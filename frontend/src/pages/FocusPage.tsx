import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  AlertTriangle,
  Armchair,
  CheckCircle2,
  Coffee,
  Flame,
  Headphones,
  History,
  Maximize2,
  Minimize2,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Target,
  Timer,
  TrendingUp,
  Volume2,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { useTimerStore, getRemainingSeconds } from '../stores/timerStore';
import { useNow } from '../hooks/useNow';
import {
  useCompleteTask,
  useFocusHistory,
  useFocusStats,
  useTasks,
  useUpdateFocusNote,
  useUpdateSettings,
} from '../hooks/queries';
import { getErrorMessage } from '../lib/api';
import {
  FOCUS_MODE_META,
  FOCUS_PRESETS,
  formatClock,
  formatMinutes,
} from '../lib/constants';
import { toDateKey } from '../lib/dates';
import { cn } from '../lib/utils';
import { AMBIENCE_OPTIONS, ambience, type AmbienceKind } from '../lib/audio';
import type {
  FocusSession,
  FocusSettings,
  FocusTaskRef,
  FocusType,
  TimeFormat,
} from '../types';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { Field, Input, Select, Switch, Textarea } from '../components/ui/Form';
import { Dialog } from '../components/ui/Dialog';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ProgressRing } from '../components/ui/ProgressRing';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { CardHeader } from '../components/ui/Card';

const DEFAULT_FOCUS: FocusSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  idleDetection: true,
};

const TYPE_META: Record<
  FocusType,
  { label: string; icon: LucideIcon; tone: 'accent' | 'success' | 'warning'; color: string }
> = {
  focus: { label: 'Focus', icon: Zap, tone: 'accent', color: 'rgb(var(--accent))' },
  short_break: {
    label: 'Short break',
    icon: Coffee,
    tone: 'success',
    color: 'rgb(var(--success))',
  },
  long_break: {
    label: 'Long break',
    icon: Armchair,
    tone: 'warning',
    color: 'rgb(var(--warning))',
  },
};

const HISTORY_FILTERS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'focus', label: 'Focus' },
  { value: 'short_break', label: 'Short' },
  { value: 'long_break', label: 'Long' },
];

const STATUS_META: Record<
  FocusSession['status'],
  { label: string; tone: 'success' | 'danger' | 'accent' | 'warning' }
> = {
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  running: { label: 'In progress', tone: 'accent' },
  paused: { label: 'Paused', tone: 'warning' },
};

function minutesForMode(mode: FocusType, focus: FocusSettings): number {
  if (mode === 'focus') return focus.focusMinutes;
  if (mode === 'short_break') return focus.shortBreakMinutes;
  return focus.longBreakMinutes;
}

function clockTime(date: Date, timeFormat: TimeFormat): string {
  return format(date, timeFormat === '12h' ? 'h:mm a' : 'HH:mm');
}

function formatSessionRange(
  session: FocusSession,
  today: string,
  timeFormat: TimeFormat,
): string {
  const started = new Date(session.startedAt);
  const ended = session.endedAt ? new Date(session.endedAt) : null;
  const startedOn = toDateKey(started);
  const day =
    startedOn === today ? 'Today' : format(started, 'd MMM yyyy');
  if (!ended) return `${day} · ${clockTime(started, timeFormat)}`;
  const sameDay = toDateKey(ended) === startedOn;
  const endLabel = sameDay
    ? clockTime(ended, timeFormat)
    : `${format(ended, 'd MMM')} · ${clockTime(ended, timeFormat)}`;
  return `${day} · ${clockTime(started, timeFormat)} – ${endLabel}`;
}

function taskLabel(
  taskRef: string | FocusTaskRef | null,
  tasks: Array<{ id: string; title: string }>,
): string | null {
  if (!taskRef) return null;
  if (typeof taskRef === 'string') {
    return tasks.find((task) => task.id === taskRef)?.title ?? null;
  }
  return taskRef.title;
}

function AmbienceIcon({ kind }: { kind: AmbienceKind }) {
  if (kind === 'off') return null;
  return (
    <span className="flex items-end gap-[2px]" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="w-[3px] animate-pulse rounded-full bg-current"
          style={{
            height: `${6 + index * 3}px`,
            animationDelay: `${index * 160}ms`,
            animationDuration: '1.1s',
          }}
        />
      ))}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Focus duration settings dialog                                             */
/* -------------------------------------------------------------------------- */

interface FocusSettingsDialogProps {
  open: boolean;
  onClose: () => void;
  focus: FocusSettings;
  dailyGoal: number;
  weeklyGoal: number;
}

interface FocusDialogForm {
  focusMinutes: string;
  shortBreakMinutes: string;
  longBreakMinutes: string;
  longBreakInterval: string;
  dailyFocusGoalMinutes: string;
  weeklyFocusGoalMinutes: string;
  autoStartBreaks: boolean;
  idleDetection: boolean;
}

type FocusDialogNumericField =
  | 'focusMinutes'
  | 'shortBreakMinutes'
  | 'longBreakMinutes'
  | 'longBreakInterval'
  | 'dailyFocusGoalMinutes'
  | 'weeklyFocusGoalMinutes';

function dialogFormFrom(
  focus: FocusSettings,
  dailyGoal: number,
  weeklyGoal: number,
): FocusDialogForm {
  return {
    focusMinutes: String(focus.focusMinutes),
    shortBreakMinutes: String(focus.shortBreakMinutes),
    longBreakMinutes: String(focus.longBreakMinutes),
    longBreakInterval: String(focus.longBreakInterval),
    dailyFocusGoalMinutes: String(dailyGoal),
    weeklyFocusGoalMinutes: String(weeklyGoal),
    autoStartBreaks: Boolean(focus.autoStartBreaks),
    idleDetection: focus.idleDetection !== false,
  };
}

function FocusSettingsDialog({
  open,
  onClose,
  focus,
  dailyGoal,
  weeklyGoal,
}: FocusSettingsDialogProps) {
  const updateSettings = useUpdateSettings();
  const [form, setForm] = useState<FocusDialogForm>(() =>
    dialogFormFrom(focus, dailyGoal, weeklyGoal),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setForm(dialogFormFrom(focus, dailyGoal, weeklyGoal));
    setErrors({});
  }, [open, focus, dailyGoal, weeklyGoal]);

  const setField = (key: FocusDialogNumericField, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => {
      if (!(key in previous)) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  const validate = () => {
    const next: Record<string, string> = {};
    const check = (
      key: FocusDialogNumericField,
      min: number,
      max: number,
      tooSmall: string,
      tooLarge: string,
    ) => {
      const value = Number(form[key]);
      if (!Number.isInteger(value)) next[key] = 'Enter a whole number of minutes.';
      else if (value < min) next[key] = tooSmall;
      else if (value > max) next[key] = tooLarge;
    };
    check('focusMinutes', 1, 180, 'At least 1 minute.', 'At most 180 minutes.');
    check('shortBreakMinutes', 1, 60, 'At least 1 minute.', 'At most 60 minutes.');
    check('longBreakMinutes', 1, 120, 'At least 1 minute.', 'At most 120 minutes.');
    const interval = Number(form.longBreakInterval);
    if (!Number.isInteger(interval) || interval < 2 || interval > 12) {
      next.longBreakInterval = 'Choose between 2 and 12 focus blocks.';
    }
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
    return next;
  };

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    try {
      await updateSettings.mutateAsync({
        focus: {
          focusMinutes: Number(form.focusMinutes),
          shortBreakMinutes: Number(form.shortBreakMinutes),
          longBreakMinutes: Number(form.longBreakMinutes),
          longBreakInterval: Number(form.longBreakInterval),
          autoStartBreaks: form.autoStartBreaks,
          idleDetection: form.idleDetection,
        },
        dailyFocusGoalMinutes: Number(form.dailyFocusGoalMinutes),
        weeklyFocusGoalMinutes: Number(form.weeklyFocusGoalMinutes),
      });
      toast.success('Focus preferences saved.');
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const numberField = (
    key: FocusDialogNumericField,
    label: string,
    hint: string,
    id: string,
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
    <Dialog
      open={open}
      onClose={onClose}
      title="Focus settings"
      description="Tune your focus blocks, breaks, goals and automation. Changes apply to your next idle timer."
      icon={<SlidersHorizontal className="h-5 w-5" />}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={updateSettings.isPending}>
            Cancel
          </Button>
          <Button onClick={() => void handleSubmit()} loading={updateSettings.isPending}>
            Save settings
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-1">
        <div>
          <p className="mb-1.5 text-[12px] font-medium text-muted">Presets</p>
          <div className="flex flex-wrap gap-1.5">
            {FOCUS_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  setForm((previous) => ({
                    ...previous,
                    focusMinutes: String(preset.focusMinutes),
                    shortBreakMinutes: String(preset.shortBreakMinutes),
                    longBreakMinutes: String(preset.longBreakMinutes),
                    longBreakInterval: String(preset.longBreakInterval),
                  }))
                }
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                  form.focusMinutes === String(preset.focusMinutes) &&
                    form.shortBreakMinutes === String(preset.shortBreakMinutes) &&
                    form.longBreakMinutes === String(preset.longBreakMinutes)
                    ? 'border-accent/50 bg-accent/10 text-accent'
                    : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
                )}
              >
                {preset.label} · {preset.focusMinutes}/{preset.shortBreakMinutes}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {numberField(
            'focusMinutes',
            'Focus block (minutes)',
            '1–180 minutes per focus session.',
            'focus-minutes',
          )}
          {numberField(
            'shortBreakMinutes',
            'Short break (minutes)',
            '1–60 minutes between focus blocks.',
            'short-break-minutes',
          )}
          {numberField(
            'longBreakMinutes',
            'Long break (minutes)',
            '1–120 minutes after a full cycle.',
            'long-break-minutes',
          )}
          {numberField(
            'longBreakInterval',
            'Long break every',
            'Number of focus blocks per cycle (2–12).',
            'long-break-interval',
          )}
        </div>
        <div className="space-y-4 rounded-2xl border border-line bg-surface2/40 p-4">
          {numberField(
            'dailyFocusGoalMinutes',
            'Daily focus goal (minutes)',
            'Used for your daily goal, streaks and productivity score. 15–720 minutes.',
            'daily-focus-goal',
          )}
          {numberField(
            'weeklyFocusGoalMinutes',
            'Weekly focus goal (minutes)',
            'Tracked on the Focus Room weekly progress bar. 60–5040 minutes.',
            'weekly-focus-goal',
          )}
          <div className="flex flex-wrap gap-1.5">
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
                {formatMinutes(minutes)}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2.5">
          <div className="rounded-2xl border border-line bg-surface2/40 px-4 py-3.5">
            <Switch
              id="focus-auto-breaks"
              checked={form.autoStartBreaks}
              onCheckedChange={(value) =>
                setForm((previous) => ({ ...previous, autoStartBreaks: value }))
              }
              label="Auto-start breaks"
              description="Begin the suggested short or long break automatically when a focus block finishes."
            />
          </div>
          <div className="rounded-2xl border border-line bg-surface2/40 px-4 py-3.5">
            <Switch
              id="focus-idle-detection"
              checked={form.idleDetection}
              onCheckedChange={(value) =>
                setForm((previous) => ({ ...previous, idleDetection: value }))
              }
              label="Idle detection"
              description="Pause a running focus timer after 5 minutes with no keyboard or pointer activity."
            />
          </div>
        </div>
      </form>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* Fullscreen focus overlay                                                   */
/* -------------------------------------------------------------------------- */

interface FullscreenTimerProps {
  open: boolean;
  onClose: () => void;
  remaining: number;
  progress: number;
  mode: FocusType;
  status: 'idle' | 'running' | 'paused';
  busy: boolean;
  taskTitle: string | null;
  ambienceKind: AmbienceKind;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
}

function FullscreenTimer({
  open,
  onClose,
  remaining,
  progress,
  mode,
  status,
  busy,
  taskTitle,
  ambienceKind,
  onStart,
  onPause,
  onResume,
}: FullscreenTimerProps) {
  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;
  const meta = TYPE_META[mode];
  const modeMeta = FOCUS_MODE_META[mode];

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen focus timer"
          className="fixed inset-0 z-[65] flex flex-col overflow-y-auto bg-bg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-90"
            style={{
              background:
                mode === 'focus'
                  ? 'radial-gradient(60% 60% at 50% 38%, rgb(var(--accent) / 0.18), transparent 70%)'
                  : mode === 'short_break'
                    ? 'radial-gradient(60% 60% at 50% 38%, rgb(var(--success) / 0.16), transparent 70%)'
                    : 'radial-gradient(60% 60% at 50% 38%, rgb(var(--warning) / 0.16), transparent 70%)',
            }}
          />
          <div className="relative flex items-center justify-between px-5 py-4 sm:px-8">
            <span className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">
              <meta.icon className="h-4 w-4" style={{ color: meta.color }} aria-hidden="true" />
              {meta.label}
              {ambienceKind !== 'off' ? (
                <span className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-surface2 px-2 py-1 text-[10.5px] font-medium normal-case tracking-normal text-muted">
                  <Headphones className="h-3 w-3" aria-hidden="true" />
                  {AMBIENCE_OPTIONS.find((option) => option.value === ambienceKind)?.label}
                </span>
              ) : null}
            </span>
            <Button variant="secondary" size="sm" onClick={onClose}>
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
              Exit fullscreen
            </Button>
          </div>

          <div className="relative flex flex-1 flex-col items-center justify-center px-5 pb-10">
            <div className="relative">
              {status === 'running' ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-3 animate-pulse-ring rounded-full"
                  style={{
                    backgroundColor:
                      mode === 'focus'
                        ? 'rgb(var(--accent) / 0.14)'
                        : mode === 'short_break'
                          ? 'rgb(var(--success) / 0.14)'
                          : 'rgb(var(--warning) / 0.14)',
                  }}
                />
              ) : null}
              <ProgressRing
                value={progress}
                size={320}
                stroke={14}
                color={meta.color}
                ariaLabel={`${modeMeta.label}: ${formatClock(remaining)} remaining`}
              >
                <span className="tnum text-[64px] font-semibold leading-none tracking-[-0.05em] text-ink sm:text-[78px]">
                  {formatClock(remaining)}
                </span>
                <span className="mt-3 text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">
                  {status === 'running' ? 'In focus' : status === 'paused' ? 'Paused' : 'Ready'}
                </span>
              </ProgressRing>
            </div>

            <p className="mt-7 max-w-md text-center text-[15px] font-medium leading-relaxed text-ink sm:text-[17px]">
              {taskTitle ?? modeMeta.blurb}
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
              {status === 'idle' ? (
                <Button size="lg" onClick={onStart} loading={busy}>
                  <Play className="h-5 w-5" aria-hidden="true" />
                  Start {mode === 'focus' ? 'focus' : 'break'}
                </Button>
              ) : status === 'running' ? (
                <Button size="lg" onClick={onPause} loading={busy}>
                  <Pause className="h-5 w-5" aria-hidden="true" />
                  Pause
                </Button>
              ) : (
                <Button size="lg" onClick={onResume} loading={busy}>
                  <Play className="h-5 w-5" aria-hidden="true" />
                  Resume
                </Button>
              )}
            </div>
            <p className="mt-5 text-center text-[11.5px] text-muted">
              Press Esc to return to the Focus Room.
            </p>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

/* -------------------------------------------------------------------------- */
/* Session history row                                                        */
/* -------------------------------------------------------------------------- */

function SessionRow({
  session,
  today,
  timeFormat,
  taskTitle,
}: {
  session: FocusSession;
  today: string;
  timeFormat: TimeFormat;
  taskTitle: string | null;
}) {
  const meta = TYPE_META[session.type];
  const status = STATUS_META[session.status];
  const Icon = meta.icon;
  const rangeLabel = formatSessionRange(session, today, timeFormat);
  const updateNote = useUpdateFocusNote();
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(session.note ?? '');

  const handleSaveNote = async () => {
    try {
      await updateNote.mutateAsync({ id: session.id, note: noteDraft.trim() });
      toast.success('Session note saved.');
      setEditingNote(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <li className="flex items-start gap-3 rounded-2xl border border-line bg-surface2/25 p-3.5">
      <span
        className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
        style={{
          backgroundColor:
            session.type === 'focus'
              ? 'rgb(var(--accent) / 0.12)'
              : session.type === 'short_break'
                ? 'rgb(var(--success) / 0.12)'
                : 'rgb(var(--warning) / 0.12)',
          color: meta.color,
        }}
      >
        <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[13px] font-semibold text-ink">{meta.label}</span>
          <Badge tone={status.tone}>{status.label}</Badge>
          {session.status === 'completed' ? null : (
            <span className="text-[11px] text-muted">
              {session.status === 'running' || session.status === 'paused' ? 'in progress' : 'cancelled'}
            </span>
          )}
        </div>
        <p className="tnum mt-1 text-[12px] text-muted">{rangeLabel}</p>
        {taskTitle ? (
          <p className="mt-1.5 flex items-start gap-1.5 text-[12px] leading-snug text-ink/80">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span className="break-words">{taskTitle}</span>
          </p>
        ) : null}
        {editingNote ? (
          <div className="mt-2 space-y-2">
            <label htmlFor={`session-note-${session.id}`} className="sr-only">
              Session note
            </label>
            <Textarea
              id={`session-note-${session.id}`}
              rows={2}
              maxLength={1000}
              placeholder="What did you work on?"
              value={noteDraft}
              onChange={(changeEvent) => setNoteDraft(changeEvent.target.value)}
              className="text-[12px]"
            />
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="soft"
                loading={updateNote.isPending}
                onClick={() => void handleSaveNote()}
              >
                Save note
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={updateNote.isPending}
                onClick={() => {
                  setNoteDraft(session.note ?? '');
                  setEditingNote(false);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-1.5">
            {session.note ? (
              <p className="whitespace-pre-wrap break-words text-[12px] leading-relaxed text-muted">
                {session.note}
              </p>
            ) : null}
            {session.status !== 'running' && session.status !== 'paused' ? (
              <button
                type="button"
                onClick={() => {
                  setNoteDraft(session.note ?? '');
                  setEditingNote(true);
                }}
                className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-accent transition-colors hover:text-accent/80"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                {session.note ? 'Edit note' : 'Add note'}
              </button>
            ) : null}
          </div>
        )}
      </div>
      <div className="shrink-0 text-right">
        <p className="tnum text-[14px] font-semibold text-ink">
          {session.status === 'completed'
            ? formatMinutes(session.durationMinutes)
            : formatMinutes(session.plannedMinutes)}
        </p>
        <p className="mt-0.5 text-[10.5px] text-muted">
          {session.status === 'completed' ? 'focused' : 'planned'}
        </p>
      </div>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function FocusPage() {
  const settings = useAuthStore((state) => state.settings);
  const [searchParams, setSearchParams] = useSearchParams();
  const focusPrefs = settings?.focus ?? DEFAULT_FOCUS;
  const timeFormat: TimeFormat = settings?.timeFormat ?? '24h';

  const nowTick = useNow(60_000);
  const today = toDateKey(new Date(nowTick));

  const status = useTimerStore((state) => state.status);
  const mode = useTimerStore((state) => state.mode);
  const durationSec = useTimerStore((state) => state.durationSec);
  const endsAt = useTimerStore((state) => state.endsAt);
  const pausedRemainingSec = useTimerStore((state) => state.pausedRemainingSec);
  const sessionId = useTimerStore((state) => state.sessionId);
  const taskId = useTimerStore((state) => state.taskId);
  const note = useTimerStore((state) => state.note);
  const busy = useTimerStore((state) => state.busy);
  const completing = useTimerStore((state) => state.completing);
  const lastCompleted = useTimerStore((state) => state.lastCompleted);
  const configure = useTimerStore((state) => state.configure);
  const setTaskId = useTimerStore((state) => state.setTaskId);
  const setNote = useTimerStore((state) => state.setNote);
  const start = useTimerStore((state) => state.start);
  const pause = useTimerStore((state) => state.pause);
  const resume = useTimerStore((state) => state.resume);
  const reset = useTimerStore((state) => state.reset);

  const updateFocusNote = useUpdateFocusNote();
  const completeTask = useCompleteTask();

  const tickNow = useNow(status === 'running' ? 250 : 1000);
  const remaining = getRemainingSeconds(
    { status, endsAt, pausedRemainingSec, durationSec },
    tickNow,
  );
  const progress =
    status === 'idle' || durationSec <= 0
      ? 0
      : Math.max(0, Math.min(100, (1 - remaining / durationSec) * 100));

  const activeMode = status === 'idle' ? mode : mode;
  const modeMeta = FOCUS_MODE_META[activeMode];
  const modeTypeMeta = TYPE_META[activeMode];

  const tasksQuery = useTasks(
    { view: 'all', limit: 100, today, sort: 'dueDate', direction: 'asc' },
    status === 'idle',
  );
  const pendingTasks = useMemo(
    () => (tasksQuery.data?.items ?? []).filter((task) => task.status === 'pending'),
    [tasksQuery.data],
  );
  const activeTaskTitle = useMemo(
    () => pendingTasks.find((task) => task.id === taskId)?.title ?? null,
    [pendingTasks, taskId],
  );
  const linkedPendingTask = useMemo(
    () => pendingTasks.find((task) => task.id === taskId) ?? null,
    [pendingTasks, taskId],
  );

  const statsQuery = useFocusStats(today);
  const stats = statsQuery.data;

  const [historyFilter, setHistoryFilter] = useState('all');
  const historyQuery = useFocusHistory({
    limit: 10,
    ...(historyFilter === 'all' ? {} : { type: historyFilter }),
  });
  const historyItems = useMemo(
    () => historyQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [historyQuery.data],
  );
  const historyTotal = historyQuery.data?.pages[0]?.pagination.total ?? 0;

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [dismissedCompletionAt, setDismissedCompletionAt] = useState<number | null>(null);
  const [completionFlash, setCompletionFlash] = useState<number | null>(null);
  const [noteDirty, setNoteDirty] = useState(false);
  const [goalNotice, setGoalNotice] = useState<string | null>(() => {
    const goal = searchParams.get('goal');
    return goal && /^\d{4}-\d{2}-\d{2}$/.test(goal) ? goal : null;
  });
  const previousCompletionRef = useRef<number | null>(lastCompleted?.at ?? null);

  /* A new session starts with a clean unsaved-note state. */
  useEffect(() => {
    setNoteDirty(false);
  }, [sessionId]);

  const saveActiveNote = async () => {
    if (!sessionId) return;
    try {
      const saved = await updateFocusNote.mutateAsync({
        id: sessionId,
        note: note.trim(),
      });
      setNote(saved.note ?? '');
      setNoteDirty(false);
      toast.success('Session note saved.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleCompleteLinkedTask = async () => {
    if (!linkedPendingTask) return;
    try {
      await completeTask.mutateAsync(linkedPendingTask.id);
      toast.success(`"${linkedPendingTask.title}" completed.`);
      if (status === 'idle') setTaskId(null);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  /* Consume ?autostart=1, ?taskId=... and ?goal=... once. */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let changed = false;

    const requestedTaskId = params.get('taskId');
    if (requestedTaskId) {
      useTimerStore.getState().setTaskId(requestedTaskId);
      params.delete('taskId');
      changed = true;
    }

    if (params.get('autostart') === '1') {
      const timer = useTimerStore.getState();
      if (timer.status === 'idle' && !timer.busy && !timer.completing) {
        const focusMinutes =
          useAuthStore.getState().settings?.focus.focusMinutes ?? DEFAULT_FOCUS.focusMinutes;
        useTimerStore.getState().configure('focus', focusMinutes);
        void useTimerStore.getState().start();
      }
      params.delete('autostart');
      changed = true;
    }

    if (params.get('goal')) {
      const goal = params.get('goal');
      if (goal && /^\d{4}-\d{2}-\d{2}$/.test(goal)) setGoalNotice(goal);
      params.delete('goal');
      changed = true;
    }

    if (changed) {
      setSearchParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Completion flash: chime is handled by the store; we animate the card. */
  useEffect(() => {
    const at = lastCompleted?.at ?? null;
    if (at && at !== previousCompletionRef.current) {
      setCompletionFlash(at);
      const timer = window.setTimeout(() => setCompletionFlash(null), 1600);
      previousCompletionRef.current = at;
      return () => window.clearTimeout(timer);
    }
    previousCompletionRef.current = at;
    return undefined;
  }, [lastCompleted]);

  /* Ambience is owned by this page; stop it when leaving. */
  useEffect(() => {
    return () => {
      ambience.stop();
    };
  }, []);

  const [ambienceKind, setAmbienceKind] = useState<AmbienceKind>(() => {
    const kind = ambience.getKind();
    return kind === 'off' ? 'off' : kind;
  });
  const [volume, setVolume] = useState(() => ambience.getVolume());

  const chooseAmbience = (kind: AmbienceKind) => {
    setAmbienceKind(kind);
    if (kind === 'off') {
      ambience.stop();
      return;
    }
    void ambience.play(kind);
  };

  const changeVolume = (value: number) => {
    setVolume(value);
    ambience.setVolume(value);
  };

  const selectMode = (nextMode: FocusType) => {
    if (status !== 'idle') return;
    configure(nextMode, minutesForMode(nextMode, focusPrefs));
  };

  const startMode = (nextMode: FocusType) => {
    if (status !== 'idle' || busy) return;
    configure(nextMode, minutesForMode(nextMode, focusPrefs));
    void start();
  };

  const handleReset = async () => {
    await reset();
    setConfirmReset(false);
  };

  const cycleInterval = Math.max(2, focusPrefs.longBreakInterval);
  const todaySessions = stats?.todaySessions ?? 0;
  const cycleDone = todaySessions % cycleInterval;
  const nextIsLongBreak = cycleDone === 0 && todaySessions > 0;

  const showCompletion =
    Boolean(lastCompleted) &&
    status === 'idle' &&
    lastCompleted?.at !== dismissedCompletionAt;

  const completionLongBreak = nextIsLongBreak;
  const suggestedBreakMinutes = completionLongBreak
    ? focusPrefs.longBreakMinutes
    : focusPrefs.shortBreakMinutes;

  const modeTabs: Array<{ value: FocusType; label: string }> = [
    { value: 'focus', label: FOCUS_MODE_META.focus.label },
    { value: 'short_break', label: FOCUS_MODE_META.short_break.label },
    { value: 'long_break', label: FOCUS_MODE_META.long_break.label },
  ];

  const handlePrimary = () => {
    if (status === 'idle') void start();
    else if (status === 'running') void pause();
    else void resume();
  };

  return (
    <div>
      <PageHeader
        eyebrow="Focus"
        title="Focus Room"
        subtitle="Protect one block at a time. Sessions are saved to your account as they run — reload or switch tabs without losing progress."
        actions={
          <>
            <Button variant="secondary" onClick={() => setSettingsOpen(true)}>
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Focus settings
            </Button>
            <Button variant="secondary" onClick={() => setFullscreen(true)}>
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
              Fullscreen
            </Button>
          </>
        }
      />

      {goalNotice ? (
        <div
          role="status"
          className="mb-5 flex flex-col gap-3 rounded-2xl border border-success/30 bg-success/10 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-success/15 text-success">
              <Target className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[13.5px] font-semibold text-ink">
                Daily focus goal reached{goalNotice === today ? ' today' : ''}!
              </p>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
                {goalNotice === today
                  ? 'Every focused minute counted toward your goal. Anything more is a bonus.'
                  : `You hit your goal on ${format(parseKey(goalNotice), 'd MMMM yyyy')}.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setGoalNotice(null)}
            aria-label="Dismiss goal notice"
            className="self-end rounded-lg px-2 py-1 text-[12px] font-semibold text-success transition-colors hover:bg-success/10 sm:self-auto"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Left: timer + ambience */}
        <div className="min-w-0 space-y-5">
          <section
            aria-label="Focus timer"
            className="card relative overflow-hidden p-5 sm:p-7"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full opacity-70"
              style={{
                background:
                  activeMode === 'focus'
                    ? 'radial-gradient(circle, rgb(var(--accent) / 0.22), transparent 68%)'
                    : activeMode === 'short_break'
                      ? 'radial-gradient(circle, rgb(var(--success) / 0.2), transparent 68%)'
                      : 'radial-gradient(circle, rgb(var(--warning) / 0.2), transparent 68%)',
              }}
            />

            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="no-scrollbar -mx-1 max-w-full overflow-x-auto px-1 pb-0.5">
                <SegmentedControl
                  options={modeTabs}
                  value={activeMode}
                  onChange={selectMode}
                  ariaLabel="Timer mode"
                  disabled={status !== 'idle'}
                  size="sm"
                />
              </div>
              <div className="flex items-center gap-1.5 text-[11px]">
                {Array.from({ length: cycleInterval }).map((_, index) => {
                  const filled = index < cycleDone;
                  return (
                    <span
                      key={index}
                      aria-hidden="true"
                      className={cn(
                        'h-1.5 w-5 rounded-full transition-colors',
                        filled ? 'bg-accent' : 'bg-surface2',
                      )}
                    />
                  );
                })}
                <span className="ml-1.5 text-[11.5px] text-muted">
                  {todaySessions} focus session{todaySessions === 1 ? '' : 's'} today
                </span>
              </div>
            </div>

            {status !== 'idle' ? (
              <p className="relative mt-2 text-[11.5px] text-muted">
                Mode is locked while a session is active. Pause or reset to switch.
              </p>
            ) : null}

            <div className="relative mt-7 flex flex-col items-center">
              <div className="relative">
                {status === 'running' ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-2 animate-pulse-ring rounded-full opacity-70"
                    style={{
                      background:
                        activeMode === 'focus'
                          ? 'rgb(var(--accent) / 0.12)'
                          : activeMode === 'short_break'
                            ? 'rgb(var(--success) / 0.12)'
                            : 'rgb(var(--warning) / 0.12)',
                    }}
                  />
                ) : null}
                <ProgressRing
                  value={progress}
                  size={264}
                  stroke={13}
                  color={modeTypeMeta.color}
                  ariaLabel={`${modeMeta.label}: ${formatClock(remaining)} remaining`}
                >
                  <span
                    className={cn(
                      'tnum text-[54px] font-semibold leading-none tracking-[-0.05em] text-ink transition-transform duration-500 sm:text-[60px]',
                      completionFlash === lastCompleted?.at && lastCompleted
                        ? 'scale-95'
                        : 'scale-100',
                    )}
                  >
                    {formatClock(remaining)}
                  </span>
                  <span
                    className={cn(
                      'mt-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em]',
                      status === 'running'
                        ? 'bg-accent/10 text-accent'
                        : status === 'paused'
                          ? 'bg-warning/10 text-warning'
                          : 'bg-surface2 text-muted',
                    )}
                  >
                    {status === 'running'
                      ? activeMode === 'focus'
                        ? 'Focusing'
                        : 'On a break'
                      : status === 'paused'
                        ? 'Paused'
                        : modeMeta.shortLabel}
                  </span>
                </ProgressRing>
              </div>

              <p className="mt-5 max-w-md text-center text-[13px] leading-relaxed text-muted">
                {status === 'idle'
                  ? modeMeta.blurb
                  : status === 'paused'
                    ? 'Paused — your remaining time is held safely until you resume.'
                    : completing
                      ? 'Completing and saving your session…'
                      : activeMode === 'focus'
                        ? 'Stay with it. The countdown runs on real timestamps, so accuracy never drifts.'
                        : 'Step away from the screen. Breathe, stretch, refill.'}
              </p>

              <div className="mt-6 flex w-full flex-wrap items-center justify-center gap-2.5">
                {status === 'idle' ? (
                  <Button
                    size="lg"
                    className="min-w-[190px]"
                    onClick={() => void start()}
                    loading={busy}
                  >
                    <Play className="h-5 w-5" aria-hidden="true" />
                    Start {activeMode === 'focus' ? 'focus' : 'break'}
                  </Button>
                ) : status === 'running' ? (
                  <>
                    <Button
                      size="lg"
                      variant="secondary"
                      className="min-w-[140px]"
                      onClick={() => void pause()}
                      loading={busy}
                    >
                      <Pause className="h-5 w-5" aria-hidden="true" />
                      Pause
                    </Button>
                    <Button
                      size="lg"
                      variant="ghost"
                      onClick={() => setConfirmReset(true)}
                      disabled={busy || completing}
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      Reset
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      size="lg"
                      className="min-w-[150px]"
                      onClick={() => void resume()}
                      loading={busy}
                    >
                      <Play className="h-5 w-5" aria-hidden="true" />
                      Resume
                    </Button>
                    <Button
                      size="lg"
                      variant="ghost"
                      onClick={() => setConfirmReset(true)}
                      disabled={busy || completing}
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      Reset
                    </Button>
                  </>
                )}
              </div>

              {sessionId && activeMode === 'focus' ? (
                <p className="mt-4 flex items-center justify-center gap-1.5 text-[12px] text-muted">
                  <CheckCircle2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  {activeTaskTitle
                    ? `Working on: ${activeTaskTitle}`
                    : 'Unassigned focus session'}
                </p>
              ) : null}
            </div>

            {/* Completion banner */}
            <AnimatePresence initial={false}>
              {showCompletion && lastCompleted ? (
                <motion.div
                  initial={{ opacity: 0, y: 10, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: 'auto' }}
                  exit={{ opacity: 0, y: -6, height: 0 }}
                  className="relative mt-6 overflow-hidden"
                >
                  <div
                    className={cn(
                      'rounded-2xl border p-4 sm:p-5',
                      completionFlash === lastCompleted.at
                        ? 'border-success/50 bg-success/[0.14]'
                        : 'border-success/25 bg-success/[0.08]',
                      'transition-colors duration-700',
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <motion.span
                        initial={{ scale: 0.6 }}
                        animate={{ scale: completionFlash === lastCompleted.at ? [1, 1.15, 1] : 1 }}
                        transition={{ duration: 0.5 }}
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-success/15 text-success"
                      >
                        {lastCompleted.mode === 'focus' ? (
                          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <Coffee className="h-5 w-5" aria-hidden="true" />
                        )}
                      </motion.span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-semibold text-ink">
                          {lastCompleted.mode === 'focus'
                            ? 'Focus block complete'
                            : 'Break complete'}
                        </p>
                        <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
                          {lastCompleted.mode === 'focus'
                            ? `You focused for ${formatMinutes(lastCompleted.minutes)}. ${
                                completionLongBreak
                                  ? `That completes a full cycle of ${cycleInterval} — take a longer reset.`
                                  : 'Nice work. A short break will keep your attention sharp.'
                              }`
                            : `You took ${formatMinutes(lastCompleted.minutes)}. Ready to pick the next focus block?`}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {lastCompleted.mode === 'focus' ? (
                            <>
                              <Button
                                size="sm"
                                variant="soft"
                                onClick={() =>
                                  startMode(completionLongBreak ? 'long_break' : 'short_break')
                                }
                                disabled={busy}
                              >
                                <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
                                Start {completionLongBreak ? 'long ' : 'short '}break ({suggestedBreakMinutes}m)
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => startMode('focus')}
                                disabled={busy}
                              >
                                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                                Another focus block
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="soft"
                              onClick={() => startMode('focus')}
                              disabled={busy}
                            >
                              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                              Start focus ({focusPrefs.focusMinutes}m)
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setDismissedCompletionAt(lastCompleted.at)}
                          >
                            Dismiss
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </section>

          {/* Task association */}
          <section className="card p-5" aria-label="Focus intention">
            <CardHeader
              icon={<CheckCircle2 className="h-[18px] w-[18px]" />}
              title="What are you focusing on?"
              subtitle="Optionally link a pending task so the session counts toward it."
            />
            <div className="mt-4">
              <Field
                label="Linked task"
                htmlFor="focus-task"
                hint={
                  status !== 'idle'
                    ? 'Task can be changed once the current session ends.'
                    : pendingTasks.length === 0 && !tasksQuery.isLoading
                      ? 'No pending tasks yet — add one in Tasks to link it here.'
                      : 'Only pending tasks are shown.'
                }
              >
                <Select
                  id="focus-task"
                  value={taskId ?? ''}
                  disabled={status !== 'idle' || tasksQuery.isLoading}
                  onChange={(event) => setTaskId(event.target.value || null)}
                >
                  <option value="">No task — open focus</option>
                  {taskId && !pendingTasks.some((task) => task.id === taskId) ? (
                    <option value={taskId}>
                      {activeTaskTitle ?? 'Current task'}
                    </option>
                  ) : null}
                  {pendingTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                      {task.dueDate ? ` · due ${format(parseKey(task.dueDate), 'd MMM')}` : ''}
                    </option>
                  ))}
                </Select>
              </Field>
              {tasksQuery.isError ? (
                <p className="mt-2 text-[12px] text-danger">
                  Tasks couldn&apos;t load. You can still focus without a linked task.
                </p>
              ) : null}
              {linkedPendingTask ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface2/30 px-3 py-2.5">
                  <p className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink">
                    {linkedPendingTask.title}
                  </p>
                  <Button
                    size="sm"
                    variant="soft"
                    loading={completeTask.isPending}
                    onClick={() => void handleCompleteLinkedTask()}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Mark complete
                  </Button>
                </div>
              ) : null}
              {sessionId ? (
                <div className="mt-4 border-t border-line pt-4">
                  <Field
                    label="Session note"
                    htmlFor="focus-note"
                    hint="Saved with this session so you remember what you worked on."
                  >
                    <Textarea
                      id="focus-note"
                      rows={2}
                      maxLength={1000}
                      placeholder="e.g. Drafted the onboarding email"
                      value={note}
                      onChange={(changeEvent) => {
                        setNote(changeEvent.target.value);
                        setNoteDirty(true);
                      }}
                    />
                  </Field>
                  <div className="mt-2 flex justify-end">
                    <Button
                      size="sm"
                      variant="soft"
                      loading={updateFocusNote.isPending}
                      disabled={!noteDirty}
                      onClick={() => void saveActiveNote()}
                    >
                      Save note
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          {/* Ambience */}
          <section className="card p-5" aria-label="Ambience">
            <CardHeader
              icon={<Headphones className="h-[18px] w-[18px]" />}
              title="Ambience"
              subtitle="Procedural sound generated in your browser — nothing to download."
              action={
                ambienceKind !== 'off' ? (
                  <Badge tone="accent">
                    <AmbienceIcon kind={ambienceKind} />
                    Playing
                  </Badge>
                ) : (
                  <Badge tone="outline">Silent</Badge>
                )
              }
            />
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {AMBIENCE_OPTIONS.map((option) => {
                const active = ambienceKind === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => chooseAmbience(option.value)}
                    className={cn(
                      'rounded-2xl border px-3 py-3 text-left transition-all duration-200',
                      active
                        ? 'border-accent/50 bg-accent/[0.08] shadow-soft'
                        : 'border-line bg-surface2/30 hover:border-line-strong hover:bg-surface2/60',
                    )}
                  >
                    <span
                      className={cn(
                        'block text-[13px] font-semibold',
                        active ? 'text-accent' : 'text-ink',
                      )}
                    >
                      {option.label}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted">
                      {option.hint}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Volume2 className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              <label htmlFor="ambience-volume" className="sr-only">
                Ambience volume
              </label>
              <input
                id="ambience-volume"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(volume * 100)}
                onChange={(event) => changeVolume(Number(event.target.value) / 100)}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-surface2 accent-accent"
              />
              <span className="tnum w-10 shrink-0 text-right text-[12px] font-medium text-muted">
                {Math.round(volume * 100)}%
              </span>
            </div>
            {ambienceKind !== 'off' ? (
              <div className="mt-3">
                <Button variant="ghost" size="sm" onClick={() => chooseAmbience('off')}>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Stop ambience
                </Button>
              </div>
            ) : null}
          </section>
        </div>

        {/* Right: stats + history */}
        <aside className="min-w-0 space-y-5">
          <section aria-label="Focus statistics">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">
                Today at a glance
              </h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Edit focus settings"
                title="Focus settings"
                className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface2 hover:text-ink"
              >
                <Settings2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {statsQuery.isLoading ? (
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="card p-4" aria-hidden="true">
                    <Skeleton className="h-8 w-8 rounded-xl" />
                    <Skeleton className="mt-4 h-5 w-14" />
                    <Skeleton className="mt-2 h-3 w-20" />
                  </div>
                ))}
              </div>
            ) : statsQuery.isError || !stats ? (
              <div className="card p-5 text-center">
                <AlertTriangle className="mx-auto h-5 w-5 text-danger" aria-hidden="true" />
                <p className="mt-2 text-[13px] font-medium text-danger">
                  Focus stats couldn&apos;t load.
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-3"
                  onClick={() => void statsQuery.refetch()}
                >
                  Try again
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <StatCard
                  label="Focus today"
                  value={formatMinutes(stats.todayMinutes)}
                  hint={`Goal ${formatMinutes(stats.goalMinutes)}`}
                  icon={Timer}
                  tone="accent"
                />
                <StatCard
                  label="Sessions"
                  value={stats.todaySessions}
                  hint={`${formatMinutes(stats.weekMinutes)} this week`}
                  icon={Zap}
                  tone="warning"
                />
                <StatCard
                  label="Daily goal"
                  value={`${stats.goalPercent}%`}
                  hint={`${formatMinutes(stats.weekMinutes)} focused this week`}
                  icon={Target}
                  tone="success"
                />
                <StatCard
                  label="Streak"
                  value={`${stats.currentStreak}d`}
                  hint={`Best ${stats.bestStreak} day${stats.bestStreak === 1 ? '' : 's'}`}
                  icon={Flame}
                  tone="danger"
                />
              </div>
            )}
            {stats ? (
              <div className="card mt-3 p-4" aria-label="Weekly focus goal">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                    <Target className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    Weekly goal
                  </p>
                  <p className="tnum text-[12px] font-semibold text-ink">
                    {stats.weekGoalPercent}%
                  </p>
                </div>
                <div
                  className="mt-2 h-2 overflow-hidden rounded-full bg-surface2"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={stats.weekGoalPercent}
                  aria-label="Weekly focus goal progress"
                >
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, stats.weekGoalPercent))}%` }}
                  />
                </div>
                <p className="mt-2 text-[11.5px] text-muted">
                  {formatMinutes(stats.weekMinutes)} of{' '}
                  {formatMinutes(stats.weekGoalMinutes)} focused this week
                </p>
              </div>
            ) : null}
          </section>

          <section className="card p-5" aria-label="Session history">
            <CardHeader
              icon={<History className="h-[18px] w-[18px]" />}
              title="Session history"
              subtitle={
                historyQuery.data
                  ? `${historyTotal} recorded session${historyTotal === 1 ? '' : 's'}`
                  : 'Your completed and cancelled sessions'
              }
            />

            <div className="no-scrollbar mt-4 overflow-x-auto pb-0.5">
              <SegmentedControl
                options={HISTORY_FILTERS}
                value={historyFilter}
                onChange={setHistoryFilter}
                ariaLabel="Filter history by session type"
                size="sm"
              />
            </div>

            <div className="mt-4">
              {historyQuery.isLoading ? (
                <div className="space-y-2.5" aria-hidden="true">
                  <Skeleton className="h-[74px] rounded-2xl" />
                  <Skeleton className="h-[74px] rounded-2xl" />
                  <Skeleton className="h-[74px] rounded-2xl" />
                </div>
              ) : historyQuery.isError ? (
                <div className="rounded-2xl border border-danger/25 bg-danger/10 px-4 py-5 text-center">
                  <p className="text-[13px] font-medium text-danger">
                    {getErrorMessage(historyQuery.error)}
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-3"
                    onClick={() => void historyQuery.refetch()}
                  >
                    Try again
                  </Button>
                </div>
              ) : historyItems.length === 0 ? (
                <EmptyState
                  compact
                  icon={History}
                  title={
                    historyFilter === 'all'
                      ? 'No sessions yet'
                      : 'No sessions of this type'
                  }
                  description={
                    historyFilter === 'all'
                      ? 'Finish a focus block or break and it will be logged here with its exact duration.'
                      : 'Try another filter, or start a session to see it recorded here.'
                  }
                />
              ) : (
                <>
                  <ul className="space-y-2.5">
                    {historyItems.map((session) => (
                      <SessionRow
                        key={session.id}
                        session={session}
                        today={today}
                        timeFormat={timeFormat}
                        taskTitle={taskLabel(session.taskId, pendingTasks)}
                      />
                    ))}
                  </ul>
                  {historyQuery.hasNextPage ? (
                    <div className="mt-4 flex justify-center">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void historyQuery.fetchNextPage()}
                        loading={historyQuery.isFetchingNextPage}
                      >
                        Load older sessions
                      </Button>
                    </div>
                  ) : (
                    <p className="mt-4 text-center text-[11.5px] text-muted/80">
                      You&apos;ve reached the beginning of your history.
                    </p>
                  )}
                </>
              )}
            </div>
          </section>

          <div className="rounded-2xl border border-line bg-surface2/30 p-4">
            <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-muted">
              <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              Cancelled sessions are kept in history for transparency but never count toward
              focus minutes, streaks, analytics or your daily goal.
            </p>
          </div>
        </aside>
      </div>

      <FocusSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        focus={focusPrefs}
        dailyGoal={settings?.dailyFocusGoalMinutes ?? 120}
        weeklyGoal={settings?.weeklyFocusGoalMinutes ?? 600}
      />

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => void handleReset()}
        title={status === 'paused' ? 'Reset this paused session?' : 'Reset this focus session?'}
        description={
          status === 'paused'
            ? 'The paused session will be cancelled and its elapsed focus time will not be saved.'
            : 'The current session will be cancelled and its focus time will not be saved. You can start a fresh one right away.'
        }
        confirmLabel="Reset timer"
        loading={busy}
      />

      <FullscreenTimer
        open={fullscreen}
        onClose={() => setFullscreen(false)}
        remaining={remaining}
        progress={progress}
        mode={activeMode}
        status={status}
        busy={busy || completing}
        taskTitle={activeTaskTitle}
        ambienceKind={ambienceKind}
        onStart={handlePrimary}
        onPause={handlePrimary}
        onResume={handlePrimary}
      />
    </div>
  );
}

function parseKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}
