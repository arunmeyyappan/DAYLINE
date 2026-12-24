import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../stores/authStore';
import { getRemainingSeconds, useTimerStore } from '../../stores/timerStore';
import { formatClock } from '../../lib/constants';

/** Pause a running focus session after this much keyboard/pointer inactivity. */
const IDLE_PAUSE_MS = 5 * 60 * 1000;
const IDLE_CHECK_MS = 15 * 1000;

const ACTIVITY_EVENTS = [
  'pointerdown',
  'pointermove',
  'keydown',
  'wheel',
  'touchstart',
  'scroll',
] as const;

/**
 * Keeps the focus timer honest:
 *  - recovers an active session from the server after load/reload,
 *  - ticks based on absolute timestamps, never on accumulated intervals,
 *  - re-syncs on visibility changes (mobile browsers throttle timers),
 *  - keeps idle durations in step with the user's saved preferences,
 *  - shows the live countdown in the browser tab title,
 *  - pauses unattended focus sessions when idle detection is enabled.
 */
export function TimerEngine() {
  const status = useAuthStore((state) => state.status);
  const settings = useAuthStore((state) => state.settings);
  const timerStatus = useTimerStore((state) => state.status);
  const timerMode = useTimerStore((state) => state.mode);
  const timerEndsAt = useTimerStore((state) => state.endsAt);
  const timerPausedRemaining = useTimerStore((state) => state.pausedRemainingSec);
  const timerDurationSec = useTimerStore((state) => state.durationSec);
  const sessionId = useTimerStore((state) => state.sessionId);

  const baseTitleRef = useRef<string>(
    typeof document !== 'undefined' ? document.title : 'DAYLINE',
  );
  const lastActivityRef = useRef(Date.now());
  const idleTriggeredRef = useRef(false);

  useEffect(() => {
    if (status !== 'authenticated') return;
    void useTimerStore.getState().recover();
  }, [status]);

  useEffect(() => {
    const tick = () => {
      void useTimerStore.getState().tick();
    };
    const interval = window.setInterval(tick, 500);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', tick);
    window.addEventListener('online', tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', tick);
      window.removeEventListener('online', tick);
    };
  }, []);

  /* Tab title countdown while a session is running or paused. */
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    if (timerStatus === 'idle') {
      document.title = baseTitleRef.current;
      return undefined;
    }
    const baseTitle = baseTitleRef.current;
    const updateTitle = () => {
      const state = useTimerStore.getState();
      const remaining = getRemainingSeconds(state, Date.now());
      const label =
        state.mode === 'focus'
          ? 'Focus'
          : state.status === 'paused'
            ? 'Paused'
            : state.mode === 'long_break'
              ? 'Long break'
              : 'Break';
      document.title = `${formatClock(remaining)} · ${label} — ${baseTitle}`;
    };
    updateTitle();
    const interval = window.setInterval(updateTitle, 1000);
    return () => {
      window.clearInterval(interval);
      document.title = baseTitle;
    };
  }, [
    timerStatus,
    timerMode,
    timerEndsAt,
    timerPausedRemaining,
    timerDurationSec,
    sessionId,
  ]);

  /* Track user activity for idle detection. */
  useEffect(() => {
    if (status !== 'authenticated') return undefined;
    const markActive = () => {
      lastActivityRef.current = Date.now();
      idleTriggeredRef.current = false;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') markActive();
    };
    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, markActive, { passive: true });
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      for (const eventName of ACTIVITY_EVENTS) {
        window.removeEventListener(eventName, markActive);
      }
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [status]);

  /* A fresh session gets a fresh idle window. */
  useEffect(() => {
    lastActivityRef.current = Date.now();
    idleTriggeredRef.current = false;
  }, [sessionId]);

  /* Pause running focus sessions left unattended. */
  useEffect(() => {
    if (status !== 'authenticated') return undefined;
    const interval = window.setInterval(() => {
      const auth = useAuthStore.getState();
      if (!auth.settings?.focus.idleDetection) return;
      const timer = useTimerStore.getState();
      if (timer.status !== 'running' || timer.mode !== 'focus') return;
      if (document.visibilityState !== 'visible') return;
      if (idleTriggeredRef.current) return;
      if (Date.now() - lastActivityRef.current < IDLE_PAUSE_MS) return;
      idleTriggeredRef.current = true;
      void (async () => {
        await timer.pause();
        if (useTimerStore.getState().status === 'paused') {
          toast('Focus timer paused after 5 minutes of inactivity.');
        }
      })();
    }, IDLE_CHECK_MS);
    return () => window.clearInterval(interval);
  }, [status]);

  useEffect(() => {
    if (!settings) return;
    const timer = useTimerStore.getState();
    if (timer.status !== 'idle' || timer.sessionId) return;
    const minutes =
      timer.mode === 'focus'
        ? settings.focus.focusMinutes
        : timer.mode === 'short_break'
          ? settings.focus.shortBreakMinutes
          : settings.focus.longBreakMinutes;
    timer.configure(timer.mode, minutes);
  }, [settings]);

  return null;
}
