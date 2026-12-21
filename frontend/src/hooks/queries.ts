import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { api } from '../lib/api';
import { queryKeys } from '../lib/queryClient';
import { useAuthStore } from '../stores/authStore';
import type {
  AnalyticsOverview,
  CalendarEvent,
  EventInputPayload,
  FocusSettings,
  FocusSession,
  FocusStats,
  NotificationListResponse,
  NotificationPreferences,
  Note,
  Paginated,
  Project,
  Settings,
  Task,
  TaskInputPayload,
  TaskStats,
  ThemeMode,
  TimeFormat,
  Paginated as PaginatedType,
} from '../types';

export interface SettingsPatch {
  theme?: ThemeMode;
  weekStartsOn?: 0 | 1;
  timeFormat?: TimeFormat;
  focus?: Partial<FocusSettings>;
  dailyFocusGoalMinutes?: number;
  notifications?: Partial<NotificationPreferences>;
  dashboardWidgets?: Settings['dashboardWidgets'];
  onboardingCompleted?: boolean;
}

function invalidate(qc: QueryClient, keys: string[][]): void {
  for (const key of keys) {
    void qc.invalidateQueries({ queryKey: key });
  }
}

function invalidateTaskData(qc: QueryClient): void {
  invalidate(qc, [
    ['tasks'],
    ['task-stats'],
    ['projects'],
    ['analytics'],
    ['daily'],
  ]);
}

function invalidateEventData(qc: QueryClient): void {
  invalidate(qc, [['events'], ['analytics'], ['daily']]);
}

/* -------------------------------------------------------------------------- */
/* Settings                                                                    */
/* -------------------------------------------------------------------------- */

export function useUpdateSettings() {
  const qc = useQueryClient();
  const setSettings = useAuthStore((state) => state.setSettings);
  return useMutation({
    mutationFn: async (patch: SettingsPatch) => {
      const result = await api.patch<{ settings: Settings }>('/settings', patch);
      return result.settings;
    },
    onSuccess: (settings) => {
      setSettings(settings);
      qc.setQueryData(queryKeys.settings, settings);
    },
  });
}

/* -------------------------------------------------------------------------- */
/* Projects                                                                    */
/* -------------------------------------------------------------------------- */

export function useProjects() {
  return useQuery({
    queryKey: queryKeys.projects,
    queryFn: async () => (await api.get<{ projects: Project[] }>('/projects')).projects,
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; color?: string }) =>
      (await api.post<{ project: Project }>('/projects', input)).project,
    onSuccess: () => invalidate(qc, [['projects']]),
  });
}

export function useUpdateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...input
    }: {
      id: string;
      name?: string;
      color?: string;
    }) => (await api.patch<{ project: Project }>(`/projects/${id}`, input)).project,
    onSuccess: () => invalidate(qc, [['projects'], ['tasks']]),
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => api.delete(`/projects/${id}`),
    onSuccess: () => {
      invalidate(qc, [['projects']]);
      invalidateTaskData(qc);
    },
  });
}

/* -------------------------------------------------------------------------- */
/* Tasks                                                                       */
/* -------------------------------------------------------------------------- */

export interface TaskListParams {
  view: 'today' | 'upcoming' | 'overdue' | 'completed' | 'all';
  search?: string;
  priority?: string;
  category?: string;
  projectId?: string;
  sort?: 'dueDate' | 'priority' | 'createdAt' | 'updatedAt' | 'title';
  direction?: 'asc' | 'desc';
  page?: number;
  limit?: number;
  today?: string;
  dueDate?: string;
}

export function useTasks(params: TaskListParams, enabled = true) {
  const query = params as unknown as Record<string, unknown>;
  return useQuery({
    queryKey: queryKeys.tasks(query),
    queryFn: () => api.get<Paginated<Task>>('/tasks', query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useTaskStats(today: string) {
  return useQuery({
    queryKey: queryKeys.taskStats(today),
    queryFn: () => api.get<TaskStats>('/tasks/stats', { today }),
    enabled: Boolean(today),
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: TaskInputPayload) =>
      (await api.post<{ task: Task }>('/tasks', payload)).task,
    onSuccess: () => invalidateTaskData(qc),
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<TaskInputPayload> & { id: string }) =>
      (await api.patch<{ task: Task }>(`/tasks/${id}`, payload)).task,
    onSuccess: () => invalidateTaskData(qc),
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => api.delete(`/tasks/${id}`),
    onSuccess: () => invalidateTaskData(qc),
  });
}

export function useCompleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      api.post<{ task: Task; nextTask: Task | null }>(`/tasks/${id}/complete`),
    onSuccess: () => invalidateTaskData(qc),
  });
}

export function useReopenTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await api.post<{ task: Task }>(`/tasks/${id}/reopen`)).task,
    onSuccess: () => invalidateTaskData(qc),
  });
}

/* -------------------------------------------------------------------------- */
/* Calendar events                                                             */
/* -------------------------------------------------------------------------- */

export function useEvents(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.events(from, to),
    queryFn: async () =>
      (await api.get<{ events: CalendarEvent[] }>('/events', { from, to })).events,
    enabled: enabled && Boolean(from) && Boolean(to),
    placeholderData: keepPreviousData,
  });
}

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: EventInputPayload) =>
      (await api.post<{ event: CalendarEvent }>('/events', payload)).event,
    onSuccess: () => invalidateEventData(qc),
  });
}

export function useUpdateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<EventInputPayload> & { id: string }) =>
      (await api.patch<{ event: CalendarEvent }>(`/events/${id}`, payload)).event,
    onSuccess: () => invalidateEventData(qc),
  });
}

export function useDeleteEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => api.delete(`/events/${id}`),
    onSuccess: () => invalidateEventData(qc),
  });
}

/* -------------------------------------------------------------------------- */
/* Focus                                                                       */
/* -------------------------------------------------------------------------- */

export function useFocusStats(today: string) {
  return useQuery({
    queryKey: queryKeys.focusStats(today),
    queryFn: () => api.get<FocusStats>('/focus/stats', { today }),
    enabled: Boolean(today),
  });
}

export function useFocusHistory(params: { limit?: number; type?: string } = {}) {
  const { limit = 10, type } = params;
  return useInfiniteQuery({
    queryKey: queryKeys.focusHistory({ limit, type }),
    queryFn: ({ pageParam }) =>
      api.get<PaginatedType<FocusSession>>('/focus/sessions', {
        page: pageParam,
        limit,
        ...(type ? { type } : {}),
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.page < lastPage.pagination.pages
        ? lastPage.pagination.page + 1
        : undefined,
  });
}

/* -------------------------------------------------------------------------- */
/* Analytics                                                                   */
/* -------------------------------------------------------------------------- */

export function useAnalytics(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.analytics(from, to),
    queryFn: () => api.get<AnalyticsOverview>('/analytics/overview', { from, to }),
    enabled: enabled && Boolean(from) && Boolean(to),
    placeholderData: keepPreviousData,
  });
}

/* -------------------------------------------------------------------------- */
/* Notes                                                                       */
/* -------------------------------------------------------------------------- */

export function useNotes(limit = 6) {
  return useQuery({
    queryKey: [...queryKeys.notes, { limit }],
    queryFn: () => api.get<Paginated<Note>>('/notes', { page: 1, limit }),
  });
}

export function useCreateNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { title?: string; content: string; pinned?: boolean }) =>
      (await api.post<{ note: Note }>('/notes', payload)).note,
    onSuccess: () => invalidate(qc, [['notes']]),
  });
}

export function useUpdateNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: {
      id: string;
      title?: string;
      content?: string;
      pinned?: boolean;
    }) => (await api.patch<{ note: Note }>(`/notes/${id}`, payload)).note,
    onSuccess: () => invalidate(qc, [['notes']]),
  });
}

export function useDeleteNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => api.delete(`/notes/${id}`),
    onSuccess: () => invalidate(qc, [['notes']]),
  });
}

/* -------------------------------------------------------------------------- */
/* Notifications                                                               */
/* -------------------------------------------------------------------------- */

export function useNotifications() {
  return useQuery({
    queryKey: queryKeys.notifications,
    queryFn: () => api.get<NotificationListResponse>('/notifications', { limit: 20 }),
    refetchInterval: 60_000,
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => invalidate(qc, [['notifications']]),
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => api.post('/notifications/read-all'),
    onSuccess: () => invalidate(qc, [['notifications']]),
  });
}
