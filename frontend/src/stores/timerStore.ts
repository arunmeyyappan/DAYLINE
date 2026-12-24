import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import toast from 'react-hot-toast';
import { api, ApiError, getErrorMessage } from '../lib/api';
import { ambience } from '../lib/audio';
import { toDateKey } from '../lib/dates';
import { queryClient } from '../lib/queryClient';
import type { ActiveFocus, FocusSession, FocusStats, FocusType } from '../types';
import { useAuthStore } from './authStore';

export type TimerStatus = 'idle' | 'running' | 'paused';

export interface TimerCompletion {
  mode: FocusType;
  minutes: number;
  at: number;
  source: 'completed' | 'recovered';
}

interface TimerState {
  status: TimerStatus;
  mode: FocusType;
  durationSec: number;
  /** Absolute epoch ms when the running session should end. */
  endsAt: number | null;
  /** Remaining seconds captured while paused. */
  pausedRemainingSec: number;
  sessionId: string | null;
  taskId: string | null;
  startedAt: number | null;
  /** Unsaved/live note for the active session (persisted for reload safety). */
  note: string;
  busy: boolean;
  completing: boolean;
  lastCompleted: TimerCompletion | null;

  configure: (mode: FocusType, minutes: number) => void;
  setTaskId: (taskId: string | null) => void;
  setNote: (note: string) => void;
  start: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  reset: () => Promise<void>;
  tick: () => Promise<void>;
  recover: () => Promise<void>;
}

const DEFAULT_FOCUS_SECONDS = 25 * 60;

/** Prevents overlapping completion requests and throttles retries. */
let completingInFlight = false;
let lastCompleteAttempt = 0;

export function getRemainingSeconds(
  state: Pick<TimerState, 'status' | 'endsAt' | 'pausedRemainingSec' | 'durationSec'>,
  now = Date.now(),
): number {
  if (state.status === 'running' && state.endsAt) {
    return Math.max(0, Math.ceil((state.endsAt - now) / 1000));
  }
  if (state.status === 'paused') {
    return Math.max(0, state.pausedRemainingSec);
  }
  return state.durationSec;
}

function fromActive(active: ActiveFocus): Partial<TimerState> {
  const session = active.session;
  const taskId =
    typeof session.taskId === 'string'
      ? session.taskId
      : session.taskId?.id ?? null;
  return {
    status: session.status === 'paused' ? 'paused' : 'running',
    mode: session.type,
    durationSec: session.plannedMinutes * 60,
    sessionId: session.id,
    taskId,
    startedAt: new Date(session.startedAt).getTime(),
    endsAt: active.endsAt ? new Date(active.endsAt).getTime() : null,
    pausedRemainingSec: active.remainingSeconds,
    note: session.note ?? '',
    busy: false,
    completing: false,
  };
}

function invalidateFocusQueries(): void {
  void queryClient.invalidateQueries({ queryKey: ['focus'] });
  void queryClient.invalidateQueries({ queryKey: ['analytics'] });
  void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  void queryClient.invalidateQueries({ queryKey: ['daily'] });
}

/**
 * Starts the next break automatically after a completed focus block when the
 * user enabled `focus.autoStartBreaks`. Long breaks follow the user's
 * long-break interval based on today's completed focus sessions.
 */
async function maybeAutoStartBreak(completedMode: FocusType): Promise<void> {
  if (completedMode !== 'focus') return;
  const settings = useAuthStore.getState().settings;
  if (!settings?.focus.autoStartBreaks) return;
  const focus = settings.focus;

  let todaySessions = 0;
  try {
    const stats = await api.get<FocusStats>('/focus/stats', {
      today: toDateKey(new Date()),
    });
    todaySessions = stats.todaySessions;
  } catch {
    // If stats are unavailable, fall back to a short break.
  }

  const interval = Math.max(2, focus.longBreakInterval);
  const isLong = todaySessions > 0 && todaySessions % interval === 0;
  const breakMode: FocusType = isLong ? 'long_break' : 'short_break';
  const minutes = isLong ? focus.longBreakMinutes : focus.shortBreakMinutes;

  const current = useTimerStore.getState();
  if (
    current.status !== 'idle' ||
    current.sessionId ||
    current.busy ||
    current.completing
  ) {
    return;
  }
  current.configure(breakMode, minutes);
  await useTimerStore.getState().start();
}

async function finishTimer(): Promise<void> {
  const state = useTimerStore.getState();
  if (!state.sessionId || completingInFlight) return;
  if (state.status === 'idle') return;

  const { sessionId, mode, durationSec } = state;
  completingInFlight = true;
  lastCompleteAttempt = Date.now();
  useTimerStore.setState({ completing: true });

  const clearToIdle = (completed: TimerCompletion | null) => {
    useTimerStore.setState({
      status: 'idle',
      sessionId: null,
      endsAt: null,
      startedAt: null,
      pausedRemainingSec: durationSec,
      note: '',
      busy: false,
      completing: false,
      lastCompleted: completed ?? state.lastCompleted,
    });
  };

  try {
    const result = await api.post<{
      session: FocusSession;
      alreadyCompleted: boolean;
    }>(`/focus/sessions/${sessionId}/complete`);

    const minutes =
      result.session.durationMinutes > 0
        ? result.session.durationMinutes
        : Math.round(durationSec / 60);
    const wantsToast =
      useAuthStore.getState().settings?.notifications.focusReminders !== false;

    clearToIdle({
      mode,
      minutes,
      at: Date.now(),
      source: result.alreadyCompleted ? 'recovered' : 'completed',
    });
    invalidateFocusQueries();

    if (wantsToast) {
      if (mode === 'focus') {
        toast.success(
          result.alreadyCompleted
            ? 'Focus session recovered and saved.'
            : 'Focus session complete — nicely done.',
        );
      } else {
        toast.success('Break complete. Ready for the next focus block?');
      }
    }
    ambience.chime();
    if (!result.alreadyCompleted) {
      void maybeAutoStartBreak(mode);
    }
  } catch (error) {
    if (
      error instanceof ApiError &&
      [400, 404, 409].includes(error.status)
    ) {
      // The server says this session can no longer be completed (cancelled or
      // already closed). Clear the local timer rather than staying stuck.
      clearToIdle(null);
      invalidateFocusQueries();
      if (error.status === 409) toast.error(getErrorMessage(error));
    } else {
      // Network failure: keep the timer state so the next tick can retry.
      useTimerStore.setState({ completing: false });
    }
  } finally {
    completingInFlight = false;
  }
}

export const useTimerStore = create<TimerState>()(
  persist(
    (set, get) => ({
      status: 'idle',
      mode: 'focus',
      durationSec: DEFAULT_FOCUS_SECONDS,
      endsAt: null,
      pausedRemainingSec: DEFAULT_FOCUS_SECONDS,
      sessionId: null,
      taskId: null,
      startedAt: null,
      note: '',
      busy: false,
      completing: false,
      lastCompleted: null,

      configure: (mode, minutes) => {
        const seconds = Math.max(60, Math.round(minutes * 60));
        const state = get();
        if (state.status !== 'idle' || state.sessionId) return;
        if (
          state.mode === mode &&
          state.durationSec === seconds
        ) {
          return;
        }
        set({
          mode,
          durationSec: seconds,
          pausedRemainingSec: seconds,
          endsAt: null,
          startedAt: null,
        });
      },

      setTaskId: (taskId) => {
        if (get().status !== 'idle') return;
        set({ taskId });
      },

      setNote: (note) => {
        set({ note: note.slice(0, 1000) });
      },

      start: async () => {
        const state = get();
        if (state.status !== 'idle' || state.busy || state.completing) return;
        if (state.durationSec < 60) return;

        set({ busy: true });
        try {
          const result = await api.post<{ active: ActiveFocus }>(
            '/focus/sessions',
            {
              type: state.mode,
              plannedMinutes: Math.max(1, Math.round(state.durationSec / 60)),
              ...(state.taskId ? { taskId: state.taskId } : {}),
            },
          );
          set({ ...fromActive(result.active), busy: false });
          invalidateFocusQueries();
        } catch (error) {
          const details = error instanceof ApiError ? error.details : undefined;
          if (
            error instanceof ApiError &&
            error.status === 409 &&
            details &&
            typeof details === 'object' &&
            'session' in details
          ) {
            // Another tab or device already started a session — adopt it.
            set({ ...fromActive(details as ActiveFocus), busy: false });
            invalidateFocusQueries();
            toast('Resumed your active session.');
            return;
          }
          set({ busy: false });
          toast.error(getErrorMessage(error));
        }
      },

      pause: async () => {
        const state = get();
        if (state.status !== 'running' || !state.sessionId || state.busy) return;
        const remaining = getRemainingSeconds(state);
        set({ busy: true });
        try {
          const result = await api.patch<{ active: ActiveFocus }>(
            `/focus/sessions/${state.sessionId}/pause`,
          );
          set({ ...fromActive(result.active), busy: false });
          invalidateFocusQueries();
        } catch (error) {
          set({ busy: false, pausedRemainingSec: remaining });
          toast.error(getErrorMessage(error));
        }
      },

      resume: async () => {
        const state = get();
        if (state.status !== 'paused' || !state.sessionId || state.busy) return;
        set({ busy: true });
        try {
          const result = await api.patch<{ active: ActiveFocus }>(
            `/focus/sessions/${state.sessionId}/resume`,
          );
          set({ ...fromActive(result.active), busy: false });
          invalidateFocusQueries();
        } catch (error) {
          set({ busy: false });
          toast.error(getErrorMessage(error));
        }
      },

      reset: async () => {
        const state = get();
        if (state.busy) return;
        const wasActive =
          Boolean(state.sessionId) &&
          (state.status === 'running' || state.status === 'paused');

        if (wasActive && state.sessionId) {
          set({ busy: true });
          try {
            await api.post(`/focus/sessions/${state.sessionId}/cancel`);
          } catch (error) {
            if (!(error instanceof ApiError && error.status === 404)) {
              set({ busy: false });
              toast.error(getErrorMessage(error));
              return;
            }
          }
        }

        set({
          status: 'idle',
          sessionId: null,
          endsAt: null,
          startedAt: null,
          pausedRemainingSec: state.durationSec,
          note: '',
          busy: false,
          completing: false,
        });
        if (wasActive) {
          invalidateFocusQueries();
          toast('Timer reset.');
        }
      },

      tick: async () => {
        const state = get();
        if (state.status !== 'running' || !state.endsAt || !state.sessionId) return;
        if (Date.now() >= state.endsAt) {
          if (Date.now() - lastCompleteAttempt > 4000) {
            await finishTimer();
          }
        }
      },

      recover: async () => {
        const local = get();
        try {
          const result = await api.get<{ active: ActiveFocus | null }>(
            '/focus/active',
          );
          if (result.active) {
            set({ ...fromActive(result.active) });
            return;
          }

          // The server has no active session. If this browser thinks one is
          // running, it either expired while the page was closed or was ended
          // elsewhere — reconcile to idle.
          if (
            local.sessionId &&
            (local.status === 'running' || local.status === 'paused')
          ) {
            const expired =
              local.status === 'running' &&
              local.endsAt !== null &&
              local.endsAt <= Date.now() + 2000;
            const minutes = Math.round(local.durationSec / 60);
            const wantsToast =
              useAuthStore.getState().settings?.notifications.focusReminders !==
              false;

            useTimerStore.setState({
              status: 'idle',
              sessionId: null,
              endsAt: null,
              startedAt: null,
              pausedRemainingSec: local.durationSec,
              note: '',
              completing: false,
              lastCompleted: expired
                ? {
                    mode: local.mode,
                    minutes,
                    at: Date.now(),
                    source: 'recovered',
                  }
                : local.lastCompleted,
            });
            invalidateFocusQueries();

            if (expired) {
              ambience.chime();
              if (wantsToast) {
                toast.success('Your focus session finished while you were away.');
              }
              void maybeAutoStartBreak(local.mode);
            }
          }
        } catch {
          // Offline or transient error — keep local state and try again on reload.
        }
      },
    }),
    {
      name: 'dayline:timer',
      version: 1,
      partialize: (state) => ({
        status: state.status,
        mode: state.mode,
        durationSec: state.durationSec,
        endsAt: state.endsAt,
        pausedRemainingSec: state.pausedRemainingSec,
        sessionId: state.sessionId,
        taskId: state.taskId,
        startedAt: state.startedAt,
        note: state.note,
      }),
    },
  ),
);
