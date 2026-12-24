import { create } from 'zustand';
import type { AccessibilityPreferences, AccentColor, SettingsTheme } from '../types';

const STORAGE_KEY = 'dayline:theme';

export type ResolvedTheme = 'light' | 'dark';

const ALL_THEMES: SettingsTheme[] = [
  'light',
  'dark',
  'system',
  'sunrise',
  'ocean',
  'midnight',
];

/** Browser chrome / meta theme-color per theme. */
const META_COLORS: Record<SettingsTheme, string> = {
  light: '#F5F5F7',
  dark: '#090B12',
  system: '#F5F5F7',
  sunrise: '#FFF4E3',
  ocean: '#EBF4FA',
  midnight: '#0A0A1A',
};

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function readStoredMode(): SettingsTheme {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored && ALL_THEMES.includes(stored as SettingsTheme)
    ? (stored as SettingsTheme)
    : 'light';
}

/** Maps a theme to the base light/dark scheme used for the `.dark` class. */
export function resolveTheme(mode: SettingsTheme): ResolvedTheme {
  if (mode === 'system') return systemPrefersDark() ? 'dark' : 'light';
  if (mode === 'midnight') return 'dark';
  if (mode === 'sunrise' || mode === 'ocean') return 'light';
  return mode;
}

function applyThemeToDocument(mode: SettingsTheme, resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
  root.setAttribute('data-theme', mode);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute(
      'content',
      mode === 'system' ? (resolved === 'dark' ? '#090B12' : '#F5F5F7') : META_COLORS[mode],
    );
  }
}

/** Applies the user's chosen accent palette via <html data-accent="...">. */
export function applyAccentColor(color: AccentColor | null | undefined): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (!color || color === 'indigo') {
    // Indigo is the built-in default; leave theme-specific accents untouched.
    root.removeAttribute('data-accent');
    return;
  }
  root.setAttribute('data-accent', color);
}

/** Applies accessibility preferences (motion, contrast, text size) to <html>. */
export function applyAccessibilityPreferences(
  prefs: AccessibilityPreferences | null | undefined,
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-reduced-motion', prefs?.reducedMotion ? 'true' : 'false');
  root.setAttribute('data-high-contrast', prefs?.highContrast ? 'true' : 'false');
  root.setAttribute('data-font-scale', prefs?.fontScale ?? 'md');
}

interface ThemeState {
  mode: SettingsTheme;
  resolved: ResolvedTheme;
  /** Sets the mode (optionally persisting locally) and applies it to the DOM. */
  setMode: (mode: SettingsTheme, persist?: boolean) => void;
  /** Re-applies the current mode, e.g. when the OS colour scheme changes. */
  apply: () => void;
  /** Applies accent color and accessibility preferences from settings. */
  applySettings: (settings: { accentColor?: AccentColor; accessibility?: AccessibilityPreferences } | null) => void;
}

const initialMode = readStoredMode();
const initialResolved = resolveTheme(initialMode);
applyThemeToDocument(initialMode, initialResolved);

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: initialMode,
  resolved: initialResolved,
  setMode: (mode, persist = true) => {
    if (persist && typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, mode);
    }
    const resolved = resolveTheme(mode);
    applyThemeToDocument(mode, resolved);
    set({ mode, resolved });
  },
  apply: () => {
    const mode = get().mode;
    const resolved = resolveTheme(mode);
    applyThemeToDocument(mode, resolved);
    set({ resolved });
  },
  applySettings: (settings) => {
    applyAccentColor(settings?.accentColor ?? null);
    applyAccessibilityPreferences(settings?.accessibility ?? null);
  },
}));