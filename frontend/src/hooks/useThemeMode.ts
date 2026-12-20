import { useCallback } from 'react';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useThemeStore } from '../stores/themeStore';
import type { ThemeMode } from '../types';
import { useUpdateSettings } from './queries';

/**
 * Reads the current theme and changes it optimistically. When the user is
 * signed in (and `sync` is true) the choice is persisted to their settings.
 */
export function useThemeMode(sync = true) {
  const mode = useThemeStore((state) => state.mode);
  const resolved = useThemeStore((state) => state.resolved);
  const applyLocal = useThemeStore((state) => state.setMode);
  const status = useAuthStore((state) => state.status);
  const updateSettings = useUpdateSettings();

  const setMode = useCallback(
    (next: ThemeMode) => {
      const previous = useThemeStore.getState().mode;
      applyLocal(next);
      if (!sync || status !== 'authenticated') return;
      updateSettings.mutate(
        { theme: next },
        {
          onError: (error) => {
            applyLocal(previous);
            toast.error(getErrorMessage(error));
          },
        },
      );
    },
    [applyLocal, status, sync, updateSettings],
  );

  const toggle = useCallback(() => {
    setMode(resolved === 'dark' ? 'light' : 'dark');
  }, [resolved, setMode]);

  return { mode, resolved, setMode, toggle };
}
