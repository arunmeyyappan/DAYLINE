import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      retry: (failureCount, error) => {
        // Never retry auth/permission/validation failures.
        if (
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500
        ) {
          return false;
        }
        return failureCount < 2;
      },
    },
    mutations: {
      retry: false,
    },
  },
});

export const queryKeys = {
  settings: ['settings'] as const,
  projects: ['projects'] as const,
  tasks: (params?: Record<string, unknown>) =>
    params ? (['tasks', params] as const) : (['tasks'] as const),
  taskStats: (today: string) => ['task-stats', today] as const,
  events: (from: string, to: string) => ['events', from, to] as const,
  eventsAll: ['events'] as const,
  focusStats: (today: string) => ['focus', 'stats', today] as const,
  focusActive: ['focus', 'active'] as const,
  focusHistory: (params?: Record<string, unknown>) =>
    params ? (['focus', 'history', params] as const) : (['focus', 'history'] as const),
  focusAll: ['focus'] as const,
  analytics: (from: string, to: string) => ['analytics', from, to] as const,
  analyticsAll: ['analytics'] as const,
  daily: (date: string) => ['daily', date] as const,
  notes: ['notes'] as const,
  notifications: ['notifications'] as const,
};
