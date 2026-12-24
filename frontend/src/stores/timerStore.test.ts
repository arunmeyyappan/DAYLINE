import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveFocus, FocusSession } from '../types';

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>();
  return {
    ...actual,
    api: {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  };
});

vi.mock('../lib/audio', () => ({
  ambience: {
    chime: vi.fn(),
    play: vi.fn(),
    stop: vi.fn(),
    setVolume: vi.fn(),
    getKind: vi.fn(() => 'off'),
    getVolume: vi.fn(() => 0.5),
  },
}));

vi.mock('../lib/queryClient', () => ({
  queryClient: {
    invalidateQueries: vi.fn(),
    clear: vi.fn(),
  },
}));

vi.mock('react-hot-toast', () => {
  const toast = Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() });
  return { default: toast };
});

import toast from 'react-hot-toast';
import { api, ApiError } from '../lib/api';
import { ambience } from '../lib/audio';
import { queryClient } from '../lib/queryClient';
import { useAuthStore } from './authStore';
import { getRemainingSeconds, useTimerStore } from './timerStore';

const mockedApi = vi.mocked(api) as unknown as {
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
  patch: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
};
const mockedToast = toast as unknown as ReturnType<typeof vi.fn> & {
  success: ReturnType<typeof vi.fn>;
  error: ReturnType<typeof vi.fn>;
};

const INITIAL_STATE = {
  status: 'idle' as const,
  mode: 'focus' as const,
  durationSec: 1500,
  endsAt: null,
  pausedRemainingSec: 1500,
  sessionId: null,
  taskId: null,
  startedAt: null,
  note: '',
  busy: false,
  completing: false,
  lastCompleted: null,
};

function makeSession(overrides: Partial<FocusSession> = {}): FocusSession {
  return {
    id: 'session-1',
    userId: 'user-1',
    taskId: null,
    type: 'focus',
    plannedMinutes: 25,
    startedAt: new Date(Date.now() - 60_000).toISOString(),
    endedAt: null,
    pausedAt: null,
    totalPausedMs: 0,
    durationMinutes: 0,
    status: 'running',
    date: '2026-12-20',
    note: '',
    createdAt: new Date(Date.now() - 60_000).toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeActive(
  sessionOverrides: Partial<FocusSession> = {},
  options: {
    remainingSeconds?: number;
    endsAt?: string | null;
  } = {},
): ActiveFocus {
  const session = makeSession(sessionOverrides);
  const endsAt =
    options.endsAt !== undefined
      ? options.endsAt
      : session.status === 'running'
        ? new Date(Date.now() + 20 * 60_000).toISOString()
        : null;
  return {
    session,
    remainingSeconds: options.remainingSeconds ?? 1200,
    endsAt,
    serverNow: new Date().toISOString(),
  };
}

let clock = new Date('2026-12-20T10:00:00.000Z').getTime();

beforeEach(() => {
  vi.useFakeTimers();
  clock += 60 * 60 * 1000; // Keep module-level retry throttle moving forward each test.
  vi.setSystemTime(clock);
  vi.clearAllMocks();
  window.localStorage.clear();
  useTimerStore.setState({ ...INITIAL_STATE });
  useAuthStore.setState({ settings: null });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getRemainingSeconds', () => {
  it('returns full duration while idle', () => {
    expect(
      getRemainingSeconds({
        status: 'idle',
        endsAt: null,
        pausedRemainingSec: 0,
        durationSec: 1500,
      }),
    ).toBe(1500);
  });

  it('derives remaining time from endsAt while running', () => {
    const now = 1_000_000;
    expect(
      getRemainingSeconds(
        {
          status: 'running',
          endsAt: now + 60_500,
          pausedRemainingSec: 0,
          durationSec: 1500,
        },
        now,
      ),
    ).toBe(61);
    expect(
      getRemainingSeconds(
        { status: 'running', endsAt: now - 5000, pausedRemainingSec: 0, durationSec: 1500 },
        now,
      ),
    ).toBe(0);
  });

  it('returns the frozen paused remainder while paused', () => {
    expect(
      getRemainingSeconds({
        status: 'paused',
        endsAt: null,
        pausedRemainingSec: 321,
        durationSec: 1500,
      }),
    ).toBe(321);
  });
});

describe('configuration while idle', () => {
  it('sets mode and duration for the selected timer mode', () => {
    useTimerStore.getState().configure('short_break', 5);
    const state = useTimerStore.getState();
    expect(state.mode).toBe('short_break');
    expect(state.durationSec).toBe(300);
    expect(state.pausedRemainingSec).toBe(300);
  });

  it('ignores configuration changes while a session is active', () => {
    useTimerStore.setState({ status: 'running', sessionId: 'session-1', endsAt: Date.now() + 1000 });
    useTimerStore.getState().configure('long_break', 15);
    expect(useTimerStore.getState().mode).toBe('focus');
    expect(useTimerStore.getState().durationSec).toBe(1500);
  });

  it('only links a task while idle', () => {
    useTimerStore.getState().setTaskId('task-1');
    expect(useTimerStore.getState().taskId).toBe('task-1');

    useTimerStore.setState({ status: 'paused' });
    useTimerStore.getState().setTaskId('task-2');
    expect(useTimerStore.getState().taskId).toBe('task-1');
  });

  it('keeps a live session note capped at 1000 characters', () => {
    useTimerStore.getState().setNote('Drafting the launch plan');
    expect(useTimerStore.getState().note).toBe('Drafting the launch plan');
    useTimerStore.getState().setNote('x'.repeat(1200));
    expect(useTimerStore.getState().note).toHaveLength(1000);
  });
});

describe('starting sessions', () => {
  it('creates a server session and adopts the active timer', async () => {
    const endsAt = new Date(Date.now() + 25 * 60_000).toISOString();
    mockedApi.post.mockResolvedValueOnce({
      active: makeActive(
        { id: 'session-9', plannedMinutes: 25, taskId: 'task-7', startedAt: new Date().toISOString() },
        { endsAt, remainingSeconds: 1500 },
      ),
    });

    useTimerStore.getState().setTaskId('task-7');
    await useTimerStore.getState().start();

    expect(mockedApi.post).toHaveBeenCalledWith('/focus/sessions', {
      type: 'focus',
      plannedMinutes: 25,
      taskId: 'task-7',
    });
    const state = useTimerStore.getState();
    expect(state.status).toBe('running');
    expect(state.sessionId).toBe('session-9');
    expect(state.taskId).toBe('task-7');
    expect(state.endsAt).toBe(new Date(endsAt).getTime());
    expect(state.busy).toBe(false);
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['focus'] });
  });

  it('lets the server reject a duplicate start and keeps the timer idle', async () => {
    mockedApi.post.mockRejectedValueOnce(new ApiError('Server exploded', 500, 'SERVER_ERROR'));

    await useTimerStore.getState().start();

    expect(useTimerStore.getState().status).toBe('idle');
    expect(useTimerStore.getState().busy).toBe(false);
    expect(mockedToast.error).toHaveBeenCalledWith('Server exploded');
  });

  it('adopts an existing active session returned in a 409 conflict', async () => {
    const active = makeActive({ id: 'existing', type: 'short_break', plannedMinutes: 5 });
    mockedApi.post.mockRejectedValueOnce(
      new ApiError('Already in progress', 409, 'CONFLICT', active),
    );

    await useTimerStore.getState().start();

    const state = useTimerStore.getState();
    expect(state.status).toBe('running');
    expect(state.sessionId).toBe('existing');
    expect(state.mode).toBe('short_break');
    expect(state.durationSec).toBe(300);
    expect(state.busy).toBe(false);
    expect(mockedToast.error).not.toHaveBeenCalled();
  });

  it('does not start while another start request is busy', async () => {
    useTimerStore.setState({ busy: true });
    await useTimerStore.getState().start();
    expect(mockedApi.post).not.toHaveBeenCalled();
  });
});

describe('pause, resume and reset', () => {
  it('pauses a running session and applies the server active payload', async () => {
    useTimerStore.setState({
      status: 'running',
      sessionId: 'session-1',
      endsAt: Date.now() + 600_000,
    });
    mockedApi.patch.mockResolvedValueOnce({
      active: makeActive(
        { id: 'session-1', status: 'paused', pausedAt: new Date().toISOString() },
        { remainingSeconds: 590, endsAt: null },
      ),
    });

    await useTimerStore.getState().pause();

    expect(mockedApi.patch).toHaveBeenCalledWith('/focus/sessions/session-1/pause');
    const state = useTimerStore.getState();
    expect(state.status).toBe('paused');
    expect(state.pausedRemainingSec).toBe(590);
    expect(state.endsAt).toBeNull();
    expect(state.busy).toBe(false);
  });

  it('keeps running state and reports an error if pausing fails', async () => {
    useTimerStore.setState({
      status: 'running',
      sessionId: 'session-1',
      endsAt: Date.now() + 600_000,
    });
    mockedApi.patch.mockRejectedValueOnce(new ApiError('Network down', 0, 'NETWORK_ERROR'));

    await useTimerStore.getState().pause();

    const state = useTimerStore.getState();
    expect(state.status).toBe('running');
    expect(state.sessionId).toBe('session-1');
    expect(state.busy).toBe(false);
    expect(mockedToast.error).toHaveBeenCalledWith('Network down');
  });

  it('resumes a paused session with a fresh absolute end time', async () => {
    useTimerStore.setState({
      status: 'paused',
      sessionId: 'session-1',
      pausedRemainingSec: 400,
      endsAt: null,
    });
    const endsAt = new Date(Date.now() + 400_000).toISOString();
    mockedApi.patch.mockResolvedValueOnce({
      active: makeActive(
        { id: 'session-1', status: 'running' },
        { remainingSeconds: 400, endsAt },
      ),
    });

    await useTimerStore.getState().resume();

    expect(mockedApi.patch).toHaveBeenCalledWith('/focus/sessions/session-1/resume');
    const state = useTimerStore.getState();
    expect(state.status).toBe('running');
    expect(state.endsAt).toBe(new Date(endsAt).getTime());
    expect(state.busy).toBe(false);
  });

  it('cancels the active session and returns to idle on reset', async () => {
    useTimerStore.setState({
      status: 'running',
      sessionId: 'session-1',
      endsAt: Date.now() + 600_000,
    });
    mockedApi.post.mockResolvedValueOnce({ session: { id: 'session-1', status: 'cancelled' } });

    await useTimerStore.getState().reset();

    expect(mockedApi.post).toHaveBeenCalledWith('/focus/sessions/session-1/cancel');
    const state = useTimerStore.getState();
    expect(state.status).toBe('idle');
    expect(state.sessionId).toBeNull();
    expect(state.endsAt).toBeNull();
    expect(state.pausedRemainingSec).toBe(1500);
    expect(state.busy).toBe(false);
  });

  it('resets locally without an API call when idle', async () => {
    await useTimerStore.getState().reset();
    expect(mockedApi.post).not.toHaveBeenCalled();
    expect(useTimerStore.getState().status).toBe('idle');
  });

  it('keeps the session when cancelling fails with a server error', async () => {
    useTimerStore.setState({
      status: 'paused',
      sessionId: 'session-1',
      endsAt: null,
    });
    mockedApi.post.mockRejectedValueOnce(new ApiError('Could not cancel', 500, 'SERVER_ERROR'));

    await useTimerStore.getState().reset();

    const state = useTimerStore.getState();
    expect(state.status).toBe('paused');
    expect(state.sessionId).toBe('session-1');
    expect(state.busy).toBe(false);
    expect(mockedToast.error).toHaveBeenCalledWith('Could not cancel');
  });
});

describe('completion lifecycle', () => {
  it('completes the session once endsAt has elapsed', async () => {
    useTimerStore.setState({
      status: 'running',
      mode: 'focus',
      durationSec: 1500,
      sessionId: 'session-1',
      endsAt: Date.now() - 500,
    });
    mockedApi.post.mockResolvedValueOnce({
      session: makeSession({ status: 'completed', durationMinutes: 25 }),
      alreadyCompleted: false,
    });

    await useTimerStore.getState().tick();

    expect(mockedApi.post).toHaveBeenCalledWith('/focus/sessions/session-1/complete');
    const state = useTimerStore.getState();
    expect(state.status).toBe('idle');
    expect(state.sessionId).toBeNull();
    expect(state.endsAt).toBeNull();
    expect(state.completing).toBe(false);
    expect(state.lastCompleted).toMatchObject({
      mode: 'focus',
      minutes: 25,
      source: 'completed',
    });
    expect(ambience.chime).toHaveBeenCalled();
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['focus'] });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['analytics'] });
    expect(mockedToast.success).toHaveBeenCalledWith('Focus session complete — nicely done.');
  });

  it('auto-starts a long break after a focus block when enabled', async () => {
    useAuthStore.setState({
      settings: {
        id: 'settings-1',
        theme: 'light',
        accentColor: 'indigo',
        accessibility: {
          reducedMotion: false,
          highContrast: false,
          fontScale: 'md',
        },
        timezoneAutoSync: true,
        weekStartsOn: 1,
        timeFormat: '24h',
        focus: {
          focusMinutes: 25,
          shortBreakMinutes: 5,
          longBreakMinutes: 15,
          longBreakInterval: 4,
          autoStartBreaks: true,
          idleDetection: true,
        },
        dailyFocusGoalMinutes: 120,
        weeklyFocusGoalMinutes: 600,
        notifications: {
          taskReminders: true,
          eventReminders: true,
          focusReminders: true,
          browserNotifications: false,
        },
        dashboardWidgets: [],
        onboardingCompleted: true,
      },
    });
    useTimerStore.setState({
      status: 'running',
      mode: 'focus',
      durationSec: 1500,
      sessionId: 'session-1',
      endsAt: Date.now() - 500,
    });
    mockedApi.post
      .mockResolvedValueOnce({
        session: makeSession({ status: 'completed', durationMinutes: 25 }),
        alreadyCompleted: false,
      })
      .mockResolvedValueOnce({
        active: makeActive(
          { id: 'break-1', type: 'long_break', plannedMinutes: 15 },
          { endsAt: new Date(Date.now() + 15 * 60_000).toISOString(), remainingSeconds: 900 },
        ),
      });
    mockedApi.get.mockResolvedValueOnce({
      todayMinutes: 100,
      todaySessions: 4,
      todayGoalPercent: 83,
      weekStart: '2026-12-14',
      weekMinutes: 400,
      weekSessions: 16,
      weekGoalMinutes: 600,
      weekGoalPercent: 67,
      currentStreak: 3,
      bestStreak: 5,
      goalMinutes: 120,
      goalPercent: 83,
    });

    await useTimerStore.getState().tick();
    for (let index = 0; index < 6; index += 1) await Promise.resolve();

    expect(mockedApi.get).toHaveBeenCalledWith('/focus/stats', {
      today: expect.any(String),
    });
    expect(mockedApi.post).toHaveBeenLastCalledWith('/focus/sessions', {
      type: 'long_break',
      plannedMinutes: 15,
      taskId: undefined,
    });
    const state = useTimerStore.getState();
    expect(state.mode).toBe('long_break');
    expect(state.status).toBe('running');
    expect(state.sessionId).toBe('break-1');
  });

  it('does not auto-start a break when the setting is off', async () => {
    useTimerStore.setState({
      status: 'running',
      mode: 'focus',
      durationSec: 1500,
      sessionId: 'session-1',
      endsAt: Date.now() - 500,
    });
    mockedApi.post.mockResolvedValueOnce({
      session: makeSession({ status: 'completed', durationMinutes: 25 }),
      alreadyCompleted: false,
    });

    await useTimerStore.getState().tick();
    for (let index = 0; index < 6; index += 1) await Promise.resolve();

    expect(mockedApi.post).toHaveBeenCalledTimes(1);
    expect(useTimerStore.getState().status).toBe('idle');
    expect(useTimerStore.getState().mode).toBe('focus');
  });

  it('marks an already-completed session as recovered without duplicating records', async () => {
    useTimerStore.setState({
      status: 'running',
      mode: 'focus',
      durationSec: 1500,
      sessionId: 'session-1',
      endsAt: Date.now() - 500,
    });
    mockedApi.post.mockResolvedValueOnce({
      session: makeSession({ status: 'completed', durationMinutes: 22 }),
      alreadyCompleted: true,
    });

    await useTimerStore.getState().tick();

    const state = useTimerStore.getState();
    expect(state.status).toBe('idle');
    expect(state.lastCompleted).toMatchObject({
      mode: 'focus',
      minutes: 22,
      source: 'recovered',
    });
    expect(mockedToast.success).toHaveBeenCalledWith('Focus session recovered and saved.');
  });

  it('does not complete before endsAt', async () => {
    useTimerStore.setState({
      status: 'running',
      sessionId: 'session-1',
      endsAt: Date.now() + 30_000,
    });

    await useTimerStore.getState().tick();

    expect(mockedApi.post).not.toHaveBeenCalled();
    expect(useTimerStore.getState().status).toBe('running');
  });

  it('retains state after a network failure, throttles retries, then recovers', async () => {
    useTimerStore.setState({
      status: 'running',
      sessionId: 'session-1',
      durationSec: 1500,
      endsAt: Date.now() - 500,
    });
    mockedApi.post.mockRejectedValueOnce(new ApiError('Offline', 0, 'NETWORK_ERROR'));

    await useTimerStore.getState().tick();

    expect(useTimerStore.getState().status).toBe('running');
    expect(useTimerStore.getState().sessionId).toBe('session-1');
    expect(useTimerStore.getState().completing).toBe(false);

    // Immediate second tick is throttled.
    await useTimerStore.getState().tick();
    expect(mockedApi.post).toHaveBeenCalledTimes(1);

    // After the throttle window, the retry succeeds.
    vi.setSystemTime(Date.now() + 5000);
    mockedApi.post.mockResolvedValueOnce({
      session: makeSession({ status: 'completed', durationMinutes: 25 }),
      alreadyCompleted: false,
    });
    await useTimerStore.getState().tick();

    expect(mockedApi.post).toHaveBeenCalledTimes(2);
    expect(useTimerStore.getState().status).toBe('idle');
    expect(useTimerStore.getState().lastCompleted).toMatchObject({ minutes: 25 });
  });

  it('clears a cancelled session reported by the server on completion', async () => {
    useTimerStore.setState({
      status: 'running',
      sessionId: 'session-1',
      endsAt: Date.now() - 500,
    });
    mockedApi.post.mockRejectedValueOnce(new ApiError('Session cancelled', 409, 'CONFLICT'));

    await useTimerStore.getState().tick();

    const state = useTimerStore.getState();
    expect(state.status).toBe('idle');
    expect(state.sessionId).toBeNull();
    expect(state.lastCompleted).toBeNull();
    expect(mockedToast.error).toHaveBeenCalledWith('Session cancelled');
  });

  it('does not double-complete while a completion request is in flight', async () => {
    useTimerStore.setState({
      status: 'running',
      sessionId: 'session-1',
      endsAt: Date.now() - 500,
    });
    let resolveRequest: (value: unknown) => void = () => undefined;
    mockedApi.post.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    );

    const first = useTimerStore.getState().tick();
    // Simulate another tick arriving before the first request settles.
    await useTimerStore.getState().tick();
    expect(mockedApi.post).toHaveBeenCalledTimes(1);

    resolveRequest({
      session: makeSession({ status: 'completed', durationMinutes: 25 }),
      alreadyCompleted: false,
    });
    await first;
    expect(useTimerStore.getState().status).toBe('idle');
    expect(mockedApi.post).toHaveBeenCalledTimes(1);
  });
});

describe('recovery from the server on load', () => {
  it('adopts an active running session from the server', async () => {
    const endsAt = new Date(Date.now() + 900_000).toISOString();
    mockedApi.get.mockResolvedValueOnce({
      active: makeActive(
        {
          id: 'remote-1',
          type: 'focus',
          plannedMinutes: 25,
          taskId: 'task-3',
          startedAt: new Date(Date.now() - 300_000).toISOString(),
        },
        { endsAt, remainingSeconds: 900 },
      ),
    });

    await useTimerStore.getState().recover();

    expect(mockedApi.get).toHaveBeenCalledWith('/focus/active');
    const state = useTimerStore.getState();
    expect(state.status).toBe('running');
    expect(state.sessionId).toBe('remote-1');
    expect(state.taskId).toBe('task-3');
    expect(state.durationSec).toBe(1500);
    expect(state.endsAt).toBe(new Date(endsAt).getTime());
    expect(state.busy).toBe(false);
    expect(state.completing).toBe(false);
  });

  it('adopts a paused session with its remaining seconds', async () => {
    mockedApi.get.mockResolvedValueOnce({
      active: makeActive(
        {
          id: 'remote-2',
          status: 'paused',
          pausedAt: new Date().toISOString(),
          plannedMinutes: 25,
        },
        { remainingSeconds: 300, endsAt: null },
      ),
    });

    await useTimerStore.getState().recover();

    const state = useTimerStore.getState();
    expect(state.status).toBe('paused');
    expect(state.sessionId).toBe('remote-2');
    expect(state.pausedRemainingSec).toBe(300);
    expect(state.endsAt).toBeNull();
  });

  it('clears an expired local running session that the server already closed', async () => {
    useTimerStore.setState({
      status: 'running',
      mode: 'short_break',
      durationSec: 300,
      sessionId: 'local-1',
      endsAt: Date.now() - 2000,
      startedAt: Date.now() - 302_000,
    });
    mockedApi.get.mockResolvedValueOnce({ active: null });

    await useTimerStore.getState().recover();

    const state = useTimerStore.getState();
    expect(state.status).toBe('idle');
    expect(state.sessionId).toBeNull();
    expect(state.endsAt).toBeNull();
    expect(state.pausedRemainingSec).toBe(300);
    expect(state.lastCompleted).toMatchObject({
      mode: 'short_break',
      minutes: 5,
      source: 'recovered',
    });
    expect(ambience.chime).toHaveBeenCalled();
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['focus'] });
  });

  it('returns to idle when the session was paused and ended elsewhere', async () => {
    useTimerStore.setState({
      status: 'paused',
      sessionId: 'local-2',
      pausedRemainingSec: 200,
      endsAt: null,
    });
    mockedApi.get.mockResolvedValueOnce({ active: null });

    await useTimerStore.getState().recover();

    const state = useTimerStore.getState();
    expect(state.status).toBe('idle');
    expect(state.sessionId).toBeNull();
    expect(state.lastCompleted).toBeNull();
    expect(ambience.chime).not.toHaveBeenCalled();
  });

  it('keeps local state when recovery fails because the network is down', async () => {
    useTimerStore.setState({
      status: 'running',
      sessionId: 'local-3',
      endsAt: Date.now() + 60_000,
    });
    mockedApi.get.mockRejectedValueOnce(new ApiError('Offline', 0, 'NETWORK_ERROR'));

    await useTimerStore.getState().recover();

    const state = useTimerStore.getState();
    expect(state.status).toBe('running');
    expect(state.sessionId).toBe('local-3');
    expect(mockedToast.error).not.toHaveBeenCalled();
  });
});
