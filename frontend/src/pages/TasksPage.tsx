import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarRange,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  Plus,
  Search,
  SearchX,
  TrendingUp,
  X,
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { useDebouncedValue, useNow } from '../hooks/useNow';
import {
  useDeleteTask,
  useProjects,
  useTaskStats,
  useTasks,
  type TaskListParams,
} from '../hooks/queries';
import { CATEGORY_OPTIONS, PRIORITY_OPTIONS } from '../lib/constants';
import { toDateKey } from '../lib/dates';
import { getErrorMessage } from '../lib/api';
import { cn } from '../lib/utils';
import type { Task } from '../types';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Form';
import { Badge } from '../components/ui/Badge';
import { ProgressRing } from '../components/ui/ProgressRing';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Skeleton, SkeletonList } from '../components/ui/Skeleton';
import { TaskCard } from '../components/tasks/TaskCard';
import { TaskDialog } from '../components/tasks/TaskDialog';
import { ProjectManagerDialog } from '../components/tasks/ProjectManagerDialog';

type TaskView = TaskListParams['view'];
type TaskSort = NonNullable<TaskListParams['sort']>;

const VIEW_OPTIONS: Array<{ value: TaskView; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'completed', label: 'Completed' },
  { value: 'all', label: 'All' },
];

const SORT_OPTIONS: Array<{ value: TaskSort; label: string }> = [
  { value: 'dueDate', label: 'Due date' },
  { value: 'priority', label: 'Priority' },
  { value: 'createdAt', label: 'Recently created' },
  { value: 'updatedAt', label: 'Recently updated' },
  { value: 'title', label: 'Title (A–Z)' },
];

const PAGE_STEP = 20;

export default function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const timeFormat = useAuthStore((state) => state.settings?.timeFormat ?? '24h');
  const now = useNow(60_000);
  const today = toDateKey(new Date(now));

  const rawView = searchParams.get('view');
  const view: TaskView = VIEW_OPTIONS.some((option) => option.value === rawView)
    ? (rawView as TaskView)
    : 'today';

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [priority, setPriority] = useState('');
  const [category, setCategory] = useState('');
  const [projectId, setProjectId] = useState('');
  const [sort, setSort] = useState<TaskSort>('dueDate');
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [projectsOpen, setProjectsOpen] = useState(false);

  const setView = (next: TaskView) => {
    const nextParams = new URLSearchParams(searchParams);
    if (next === 'today') nextParams.delete('view');
    else nextParams.set('view', next);
    setSearchParams(nextParams, { replace: true });
  };

  // Restart pagination whenever the query shape changes.
  useEffect(() => {
    setVisibleCount(PAGE_STEP);
  }, [view, debouncedSearch, priority, category, projectId, sort, direction, today]);

  const params = useMemo<TaskListParams>(
    () => ({
      view,
      today,
      limit: visibleCount,
      sort,
      direction,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(priority ? { priority } : {}),
      ...(category ? { category } : {}),
      ...(projectId ? { projectId } : {}),
    }),
    [view, today, visibleCount, sort, direction, debouncedSearch, priority, category, projectId],
  );

  const tasksQuery = useTasks(params);
  const statsQuery = useTaskStats(today);
  const { data: projects = [] } = useProjects();
  const deleteTask = useDeleteTask();

  const stats = statsQuery.data;
  const tasks = tasksQuery.data?.items ?? [];
  const pagination = tasksQuery.data?.pagination;
  const hasFilters = Boolean(search.trim() || priority || category || projectId);

  const projectMap = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  );

  const clearFilters = () => {
    setSearch('');
    setPriority('');
    setCategory('');
    setProjectId('');
  };

  const tabOptions = useMemo(
    () => [
      { value: 'today' as TaskView, label: stats ? `Today · ${stats.todayTotal}` : 'Today' },
      { value: 'upcoming' as TaskView, label: 'Upcoming' },
      { value: 'overdue' as TaskView, label: stats ? `Overdue · ${stats.overdue}` : 'Overdue' },
      {
        value: 'completed' as TaskView,
        label: stats ? `Completed · ${stats.completedAll}` : 'Completed',
      },
      { value: 'all' as TaskView, label: stats ? `All · ${stats.total}` : 'All' },
    ],
    [stats],
  );

  const handleDelete = async () => {
    if (!taskToDelete) return;
    try {
      await deleteTask.mutateAsync(taskToDelete.id);
      toast.success('Task deleted.');
      setTaskToDelete(null);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const emptyCopy: Record<
    TaskView,
    { title: string; description: string; action?: 'add' | 'today' }
  > = {
    today: {
      title: 'Nothing due today',
      description: 'Add a task for today, or check Upcoming to plan what comes next.',
      action: 'add',
    },
    upcoming: {
      title: 'No upcoming tasks',
      description: 'Tasks with a future due date will appear here so you can plan ahead.',
      action: 'add',
    },
    overdue: {
      title: "You're all caught up",
      description: 'No overdue tasks — every pending item is either due today or later.',
      action: 'today',
    },
    completed: {
      title: 'No completed tasks yet',
      description: 'Tick something off and it will land here with its completion date.',
      action: 'today',
    },
    all: {
      title: 'Your task list is empty',
      description: 'Add your first task and start turning plans into progress.',
      action: 'add',
    },
  };

  return (
    <div>
      <PageHeader
        eyebrow="Tasks"
        title="Task Manager"
        subtitle="Capture everything on your mind, then focus on what matters today."
        actions={
          <>
            <Button variant="secondary" onClick={() => setProjectsOpen(true)}>
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
              Projects
              {projects.length > 0 ? (
                <span className="rounded-full bg-surface2 px-1.5 text-[11px] font-semibold text-muted">
                  {projects.length}
                </span>
              ) : null}
            </Button>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add task
            </Button>
          </>
        }
      />

      {/* Stats row */}
      <section aria-label="Task statistics" className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {statsQuery.isLoading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card flex items-center gap-4 p-4" aria-hidden="true">
              <Skeleton className="h-16 w-16 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-5 w-14" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ))
        ) : statsQuery.isError || !stats ? (
          <div className="card col-span-2 flex flex-col items-start gap-2 p-5 xl:col-span-4">
            <p className="text-[13px] font-medium text-danger">
              We couldn&apos;t load your task statistics.
            </p>
            <Button size="sm" variant="secondary" onClick={() => void statsQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <>
            <div className="card flex items-center gap-3.5 p-4 sm:gap-4">
              <ProgressRing
                value={stats.todayPercent}
                size={64}
                stroke={7}
                ariaLabel={`${stats.todayPercent}% of today's tasks complete`}
              >
                <span className="tnum text-[15px] font-semibold text-ink">
                  {stats.todayPercent}%
                </span>
              </ProgressRing>
              <div className="min-w-0">
                <p className="truncate text-[12px] font-medium text-muted">Today&apos;s progress</p>
                <p className="tnum mt-0.5 text-[20px] font-semibold leading-none tracking-[-0.02em] text-ink">
                  {stats.todayCompleted}
                  <span className="text-[13px] font-medium text-muted"> / {stats.todayTotal}</span>
                </p>
                <p className="mt-1 truncate text-[11.5px] text-muted">
                  {stats.todayTotal === 0
                    ? 'Nothing due today'
                    : `${stats.todayPending} still pending`}
                </p>
              </div>
            </div>

            <div className="card p-4">
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    'grid h-9 w-9 place-items-center rounded-xl',
                    stats.overdue > 0 ? 'bg-danger/10 text-danger' : 'bg-surface2 text-muted',
                  )}
                >
                  <AlertTriangle className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                {stats.overdue > 0 ? <Badge tone="danger">Needs attention</Badge> : null}
              </div>
              <p className="tnum mt-3 text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink">
                {stats.overdue}
              </p>
              <p className="mt-1.5 text-[12.5px] font-medium text-muted">Overdue</p>
              <p className="mt-0.5 truncate text-[11.5px] text-muted/80">
                {stats.overdue > 0 ? 'Pending tasks past their due date' : 'Nothing is late'}
              </p>
            </div>

            <div className="card p-4">
              <div className="flex items-center justify-between">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-warning/10 text-warning">
                  <Clock className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
              </div>
              <p className="tnum mt-3 text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink">
                {stats.pending}
              </p>
              <p className="mt-1.5 text-[12.5px] font-medium text-muted">Pending tasks</p>
              <p className="mt-0.5 truncate text-[11.5px] text-muted/80">
                {stats.completedAll} completed all time
              </p>
            </div>

            <div className="card p-4">
              <div className="flex items-center justify-between">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-success/10 text-success">
                  <TrendingUp className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
              </div>
              <p className="tnum mt-3 text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink">
                {stats.weeklyPercent}%
              </p>
              <p className="mt-1.5 text-[12.5px] font-medium text-muted">This week</p>
              <p className="mt-0.5 truncate text-[11.5px] text-muted/80">
                {stats.completedDueThisWeek} of {stats.dueThisWeek} tasks due this week
              </p>
            </div>
          </>
        )}
      </section>

      {/* Views + toolbar */}
      <section className="mb-5 space-y-3">
        <div className="no-scrollbar -mx-1 overflow-x-auto px-1 pb-1">
          <SegmentedControl
            options={tabOptions}
            value={view}
            onChange={setView}
            ariaLabel="Task views"
            fill
            className="min-w-max sm:w-auto"
          />
        </div>

        <div className="card p-3.5 sm:p-4">
          <div className="flex flex-col gap-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                type="search"
                placeholder="Search tasks by title, description or tag…"
                aria-label="Search tasks"
                value={search}
                className="pl-10 pr-10"
                onChange={(event) => setSearch(event.target.value)}
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-surface2 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <Select
                aria-label="Filter by priority"
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
              >
                <option value="">All priorities</option>
                {PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label} priority
                  </option>
                ))}
              </Select>

              <Select
                aria-label="Filter by category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value="">All categories</option>
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>

              <Select
                aria-label="Filter by project"
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
              >
                <option value="">All projects</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </Select>

              <div className="flex gap-2">
                <Select
                  aria-label="Sort tasks"
                  value={sort}
                  className="min-w-0 flex-1"
                  onChange={(event) => setSort(event.target.value as TaskSort)}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                <button
                  type="button"
                  onClick={() => setDirection((value) => (value === 'asc' ? 'desc' : 'asc'))}
                  aria-label={direction === 'asc' ? 'Sort descending' : 'Sort ascending'}
                  title={direction === 'asc' ? 'Ascending — click for descending' : 'Descending — click for ascending'}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-field border border-line bg-surface2/70 text-muted transition-colors hover:border-line-strong hover:text-ink"
                >
                  {direction === 'asc' ? (
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {hasFilters || sort !== 'dueDate' || direction !== 'asc' ? (
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
                <span>Active filters:</span>
                {priority ? <Badge tone="accent">{priority} priority</Badge> : null}
                {category ? <Badge tone="accent">{category}</Badge> : null}
                {projectId ? (
                  <Badge tone="accent">
                    {projectMap.get(projectId)?.name ?? 'Project'}
                  </Badge>
                ) : null}
                {debouncedSearch ? <Badge tone="accent">“{debouncedSearch}”</Badge> : null}
                {sort !== 'dueDate' || direction !== 'asc' ? (
                  <Badge tone="neutral">
                    Sorted by {SORT_OPTIONS.find((option) => option.value === sort)?.label}{' '}
                    {direction === 'asc' ? '↑' : '↓'}
                  </Badge>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    clearFilters();
                    setSort('dueDate');
                    setDirection('asc');
                  }}
                  className="font-semibold text-accent hover:underline"
                >
                  Clear all
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Task list */}
      <section aria-label="Tasks" aria-live="polite">
        {tasksQuery.isLoading ? (
          <SkeletonList rows={4} />
        ) : tasksQuery.isError ? (
          <div className="card flex flex-col items-center px-6 py-12 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-danger/10 text-danger">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-[15px] font-semibold text-ink">Tasks couldn&apos;t load</h2>
            <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">
              {getErrorMessage(tasksQuery.error)}
            </p>
            <Button className="mt-4" variant="secondary" onClick={() => void tasksQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : tasks.length === 0 ? (
          hasFilters ? (
            <EmptyState
              icon={SearchX}
              title="No tasks match these filters"
              description="Try a different search term, or clear the filters to see every task in this view."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    clearFilters();
                    setSort('dueDate');
                    setDirection('asc');
                  }}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  Clear filters
                </Button>
              }
            />
          ) : view === 'overdue' ? (
            <EmptyState
              icon={CheckCircle2}
              title={emptyCopy[view].title}
              description={emptyCopy[view].description}
              action={
                <Button variant="secondary" onClick={() => setView('today')}>
                  <CalendarRange className="h-4 w-4" aria-hidden="true" />
                  View today&apos;s tasks
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={ListTodo}
              title={emptyCopy[view].title}
              description={emptyCopy[view].description}
              action={
                emptyCopy[view].action === 'today' ? (
                  <Button variant="secondary" onClick={() => setView('today')}>
                    <CalendarRange className="h-4 w-4" aria-hidden="true" />
                    Go to today
                  </Button>
                ) : (
                  <Button onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add task
                  </Button>
                )
              }
            />
          )
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between gap-2 text-[12px] text-muted">
              <span>
                Showing <span className="font-semibold text-ink">{tasks.length}</span> of{' '}
                <span className="font-semibold text-ink">{pagination?.total ?? tasks.length}</span>{' '}
                task{pagination?.total === 1 ? '' : 's'}
              </span>
              {tasksQuery.isFetching ? (
                <span className="inline-flex items-center gap-1.5 text-accent">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                  Updating…
                </span>
              ) : null}
            </div>

            <div className={cn('space-y-3', tasksQuery.isFetching && 'opacity-80 transition-opacity')}>
              {tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  project={task.projectId ? projectMap.get(task.projectId) : undefined}
                  today={today}
                  timeFormat={timeFormat}
                  onEdit={setEditingTask}
                  onRequestDelete={setTaskToDelete}
                />
              ))}
            </div>

            {pagination && pagination.total > tasks.length ? (
              <div className="mt-5 flex flex-col items-center gap-1.5">
                <Button
                  variant="secondary"
                  onClick={() => setVisibleCount((count) => count + PAGE_STEP)}
                  loading={tasksQuery.isFetching}
                >
                  Load more tasks
                </Button>
                <p className="text-[11.5px] text-muted">
                  {pagination.total - tasks.length} more not shown yet
                </p>
              </div>
            ) : (
              <p className="mt-6 text-center text-[11.5px] text-muted/80">
                You&apos;ve reached the end of this list.
              </p>
            )}
          </>
        )}
      </section>

      <TaskDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        defaults={view === 'today' ? { dueDate: today } : undefined}
      />

      <TaskDialog
        open={Boolean(editingTask)}
        task={editingTask}
        onClose={() => setEditingTask(null)}
      />

      <ProjectManagerDialog open={projectsOpen} onClose={() => setProjectsOpen(false)} />

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={() => void handleDelete()}
        title="Delete this task?"
        description={
          taskToDelete
            ? `"${taskToDelete.title}" will be permanently deleted. This can't be undone.`
            : 'This task will be permanently deleted.'
        }
        confirmLabel="Delete task"
        loading={deleteTask.isPending}
      />
    </div>
  );
}
