import { create } from 'zustand';
import type { ThemeMode } from '../types';

const STORAGE_KEY = 'dayline:theme';

export type ResolvedTheme = 'light' | 'dark';

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function readStoredMode(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'system'
    ? stored
    : 'light';
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === 'system') return systemPrefersDark() ? 'dark' : 'light';
  return mode;
}

function applyThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#090B12' : '#F5F5F7');
  }
}

interface ThemeState {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  /** Sets the mode (optionally persisting locally) and applies it to the DOM. */
  setMode: (mode: ThemeMode, persist?: boolean) => void;
  /** Re-applies the current mode, e.g. when the OS colour scheme changes. */
  apply: () => void;
}

const initialMode = readStoredMode();
const initialResolved = resolveTheme(initialMode);
applyThemeToDocument(initialResolved);

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: initialMode,
  resolved: initialResolved,
  setMode: (mode, persist = true) => {
    if (persist && typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, mode);
    }
    const resolved = resolveTheme(mode);
    applyThemeToDocument(resolved);
    set({ mode, resolved });
  },
  apply: () => {
    const resolved = resolveTheme(get().mode);
    applyThemeToDocument(resolved);
    set({ resolved });
  },
}));
