import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import {
  api,
  getVapidPublicKey,
  subscribePush,
  unsubscribePush,
  listPushSubscriptions,
  testPush,
} from '../lib/api';
import { queryKeys } from '../lib/queryClient';
import { useAuthStore } from '../stores/authStore';
import type {
  AnalyticsCompare,
  AnalyticsGoalTrends,
  AnalyticsHeatmap,
  AnalyticsOverview,
  AnalyticsProject,
  CalendarEvent,
  EventInputPayload,
  FocusSettings,
  FocusSession,
  FocusStats,
  Habit,
  HabitInputPayload,
  NotificationListResponse,
  NotificationPreferences,
  Note,
  Paginated,
  Project,
  Settings,
  Task,
  TaskInputPayload,
  TaskStage,
  TaskStats,
  TaskTemplate,
  ThemeMode,
  TimeFormat,
  Paginated as PaginatedType,
} from '../types';

export interface SettingsPatch {
  theme?: ThemeMode;
  accentColor?: Settings['accentColor'];
  accessibility?: Partial<Settings['accessibility']>;
  timezoneAutoSync?: boolean;
  weekStartsOn?: 0 | 1;
  timeFormat?: TimeFormat;
  focus?: Partial<FocusSettings>;
  dailyFocusGoalMinutes?: number;
  weeklyFocusGoalMinutes?: number;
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
  sort?: 'dueDate' | 'priority' | 'createdAt' | 'updatedAt' | 'title' | 'manual';
  direction?: 'asc' | 'desc';
  page?: number;
  limit?: number;
  today?: string;
  dueDate?: string;
  tag?: string;
  stage?: TaskStage;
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

export function useTask(id: string | null) {
  return useQuery({
    queryKey: ['tasks', 'detail', id],
    queryFn: async () => (await api.get<{ task: Task }>(`/tasks/${id}`)).task,
    enabled: Boolean(id),
    retry: false,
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

export function useQuickAddTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { text: string; today?: string; projectId?: string | null }) =>
      api.post<{
        task: Task;
        parsed: {
          title: string;
          dueDate: string | null;
          dueTime: string | null;
          priority: string | null;
          tags: string[];
          estimateMinutes: number | null;
          recurrence: string | null;
        };
      }>('/tasks/quick-add', payload),
    onSuccess: () => invalidateTaskData(qc),
  });
}

export function useBulkTaskAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      action: 'complete' | 'reopen' | 'delete' | 'update';
      ids: string[];
      payload?: Partial<TaskInputPayload> & {
        addTags?: string[];
        removeTags?: string[];
      };
    }) => api.post<{ action: string; affected: number }>('/tasks/bulk', payload),
    onSuccess: () => invalidateTaskData(qc),
  });
}

export function useReorderTasks() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) =>
      api.patch<{ updated: number }>('/tasks/reorder', { ids }),
    onSuccess: () => invalidateTaskData(qc),
  });
}

export function useTaskTemplates() {
  return useQuery({
    queryKey: ['task-templates'],
    queryFn: async () =>
      (await api.get<{ templates: TaskTemplate[] }>('/task-templates')).templates,
  });
}

export function useCreateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      name: string;
      title: string;
      description?: string;
      priority?: Task['priority'];
      category?: Task['category'];
      projectId?: string | null;
      tags?: string[];
      estimateMinutes?: number | null;
      recurrence?: Task['recurrence'];
      dueOffsetDays?: number | null;
      subtasks?: Array<{ title: string }>;
    }) =>
      (await api.post<{ template: TaskTemplate }>('/task-templates', payload)).template,
    onSuccess: () => invalidate(qc, [['task-templates']]),
  });
}

export function useDeleteTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => api.delete(`/task-templates/${id}`),
    onSuccess: () => invalidate(qc, [['task-templates']]),
  });
}

export function useApplyTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: {
      id: string;
      dueDate?: string | null;
      projectId?: string | null;
    }) => (await api.post<{ task: Task }>(`/task-templates/${id}/apply`, payload)).task,
    onSuccess: () => invalidateTaskData(qc),
  });
}

export function useHabits(today: string) {
  return useQuery({
    queryKey: ['habits', today],
    queryFn: async () =>
      api.get<{ habits: Habit[]; today: string }>('/habits', { today }),
    enabled: Boolean(today),
  });
}

export function useCreateHabit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: HabitInputPayload) =>
      (await api.post<{ habit: Habit }>('/habits', payload)).habit,
    onSuccess: () => invalidate(qc, [['habits']]),
  });
}

export function useUpdateHabit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: Partial<HabitInputPayload> & { id: string; archived?: boolean }) =>
      (await api.patch<{ habit: Habit }>(`/habits/${id}`, payload)).habit,
    onSuccess: () => invalidate(qc, [['habits']]),
  });
}

export function useDeleteHabit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => api.delete(`/habits/${id}`),
    onSuccess: () => invalidate(qc, [['habits']]),
  });
}

export function useToggleHabit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, date }: { id: string; date: string }) =>
      (await api.post<{ habit: Habit }>(`/habits/${id}/toggle`, { date })).habit,
    onSuccess: () => invalidate(qc, [['habits']]),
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

export function useEvent(id: string | null) {
  return useQuery({
    queryKey: ['events', 'detail', id],
    queryFn: async () => (await api.get<{ event: CalendarEvent }>(`/events/${id}`)).event,
    enabled: Boolean(id),
    retry: false,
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

export function useImportEvents() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ics: string) =>
      api.post<{ imported: number; skipped: number; total: number }>(
        '/events/import',
        { ics },
      ),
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

export function useUpdateFocusNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note: string }) =>
      (
        await api.patch<{ session: FocusSession }>(`/focus/sessions/${id}/note`, {
          note,
        })
      ).session,
    onSuccess: () => invalidate(qc, [['focus']]),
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

export function useAnalyticsHeatmap(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: ['analytics', 'heatmap', from, to],
    queryFn: () => api.get<AnalyticsHeatmap>('/analytics/heatmap', { from, to }),
    enabled: enabled && Boolean(from) && Boolean(to),
    placeholderData: keepPreviousData,
  });
}

export function useAnalyticsGoals(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: ['analytics', 'goals', from, to],
    queryFn: () => api.get<AnalyticsGoalTrends>('/analytics/goals', { from, to }),
    enabled: enabled && Boolean(from) && Boolean(to),
    placeholderData: keepPreviousData,
  });
}

export function useAnalyticsProjects(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: ['analytics', 'projects', from, to],
    queryFn: async () =>
      (
        await api.get<{ range: { from: string; to: string }; projects: AnalyticsProject[] }>(
          '/analytics/projects',
          { from, to },
        )
      ).projects,
    enabled: enabled && Boolean(from) && Boolean(to),
    placeholderData: keepPreviousData,
  });
}

export function useAnalyticsCompare(
  params: { from: string; to: string; compareFrom: string; compareTo: string },
  enabled = true,
) {
  return useQuery({
    queryKey: [
      'analytics',
      'compare',
      params.from,
      params.to,
      params.compareFrom,
      params.compareTo,
    ],
    queryFn: () => api.get<AnalyticsCompare>('/analytics/compare', params),
    enabled:
      enabled &&
      Boolean(params.from) &&
      Boolean(params.to) &&
      Boolean(params.compareFrom) &&
      Boolean(params.compareTo),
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

/* -------------------------------------------------------------------------- */
/* Push Notifications                                                          */
/* -------------------------------------------------------------------------- */

export function useVapidPublicKey() {
  return useQuery({
    queryKey: ['push', 'vapid'],
    queryFn: () => getVapidPublicKey(),
    staleTime: 24 * 60 * 60 * 1000, // 24 hours
  });
}

export function useSubscribePush() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (subscription: { endpoint: string; keys: { p256dh: string; auth: string } }) =>
      subscribePush(subscription),
    onSuccess: () => invalidate(qc, [['push', 'subscriptions']]),
  });
}

export function useUnsubscribePush() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (endpoint: string) => unsubscribePush(endpoint),
    onSuccess: () => invalidate(qc, [['push', 'subscriptions']]),
  });
}

export function useListPushSubscriptions() {
  return useQuery({
    queryKey: ['push', 'subscriptions'],
    queryFn: () => listPushSubscriptions(),
  });
}

export function useTestPush() {
  return useMutation({
    mutationFn: async (payload: { title?: string; body?: string }) => testPush(payload),
  });
}
