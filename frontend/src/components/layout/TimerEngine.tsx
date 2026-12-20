import { useEffect } from 'react';
import { useAuthStore } from '../../stores/authStore';
import { useTimerStore } from '../../stores/timerStore';

/**
 * Keeps the focus timer honest:
 *  - recovers an active session from the server after load/reload,
 *  - ticks based on absolute timestamps, never on accumulated intervals,
 *  - re-syncs on visibility changes (mobile browsers throttle timers),
 *  - keeps idle durations in step with the user's saved preferences.
 */
export function TimerEngine() {
  const status = useAuthStore((state) => state.status);
  const settings = useAuthStore((state) => state.settings);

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
