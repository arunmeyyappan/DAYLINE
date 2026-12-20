import { create } from 'zustand';
import { api } from '../lib/api';
import { queryClient } from '../lib/queryClient';
import type { Settings, User } from '../types';
import { useThemeStore } from './themeStore';

type AuthStatus = 'loading' | 'authenticated' | 'guest';

interface AuthState {
  user: User | null;
  settings: Settings | null;
  status: AuthStatus;
  bootstrap: () => Promise<void>;
  setAuth: (user: User, settings: Settings) => void;
  setUser: (user: User) => void;
  setSettings: (settings: Settings) => void;
  clear: () => void;
  logout: () => Promise<void>;
}

let bootstrapPromise: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  settings: null,
  status: 'loading',

  bootstrap: () => {
    if (!bootstrapPromise) {
      bootstrapPromise = (async () => {
        try {
          const result = await api.get<{ user: User; settings: Settings }>(
            '/auth/me',
          );
          useThemeStore.getState().setMode(result.settings.theme);
          set({
            user: result.user,
            settings: result.settings,
            status: 'authenticated',
          });
        } catch {
          set({ user: null, settings: null, status: 'guest' });
        }
      })();
    }
    return bootstrapPromise;
  },

  setAuth: (user, settings) => {
    useThemeStore.getState().setMode(settings.theme);
    queryClient.clear();
    set({ user, settings, status: 'authenticated' });
  },

  setUser: (user) => set({ user }),

  setSettings: (settings) => set({ settings }),

  clear: () => {
    queryClient.clear();
    set({ user: null, settings: null, status: 'guest' });
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Even if the network call fails, clear local state so no stale data stays.
    }
    queryClient.clear();
    set({ user: null, settings: null, status: 'guest' });
  },
}));
