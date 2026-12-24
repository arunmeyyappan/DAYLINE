import { useState } from 'react';
import toast from 'react-hot-toast';
import {
  CalendarClock,
  ChevronDown,
  Circle,
  CircleCheck,
  Clock,
  FolderKanban,
  Link2,
  Pencil,
  Repeat,
  Trash2,
} from 'lucide-react';
import type { Project, Task, TimeFormat } from '../../types';
import { CATEGORY_META, formatMinutes, formatTimeValue } from '../../lib/constants';
import { describeDue, todayKey } from '../../lib/dates';
import { cn } from '../../lib/utils';
import { getErrorMessage } from '../../lib/api';
import {
  useCompleteTask,
  useReopenTask,
  useUpdateTask,
} from '../../hooks/queries';
import { Checkbox } from '../ui/Form';
import { Badge } from '../ui/Badge';

interface TaskCardProps {
  task: Task;
  project?: Project;
  today?: string;
  timeFormat?: TimeFormat;
  onEdit: (task: Task) => void;
  onRequestDelete: (task: Task) => void;
  compact?: boolean;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}

const PRIORITY_TONE = {
  low: 'neutral',
  medium: 'accent',
  high: 'warning',
  urgent: 'danger',
} as const;

const PRIORITY_BAR = {
  low: 'bg-muted/30',
  medium: 'bg-accent/60',
  high: 'bg-warning',
  urgent: 'bg-danger',
} as const;

export function TaskCard({
  task,
  project,
  today = todayKey(),
  timeFormat = '24h',
  onEdit,
  onRequestDelete,
  compact = false,
  selectable = false,
  selected = false,
  onToggleSelect,
}: TaskCardProps) {
  const complete = useCompleteTask();
  const reopen = useReopenTask();
  const update = useUpdateTask();
  const [expanded, setExpanded] = useState(false);

  const isCompleted = task.status === 'completed';
  const overdue = !isCompleted && Boolean(task.dueDate) && task.dueDate! < today;
  const category = CATEGORY_META[task.category];
  const subtaskTotal = task.subtasks.length;
  const subtaskDone = task.subtasks.filter((subtask) => subtask.completed).length;
  const subtasksPercent = subtaskTotal > 0 ? Math.round((subtaskDone / subtaskTotal) * 100) : 0;
  const busy = complete.isPending || reopen.isPending;

  const handleToggle = async () => {
    try {
      if (isCompleted) {
        await reopen.mutateAsync(task.id);
        toast.success('Task reopened.');
      } else {
        const result = await complete.mutateAsync(task.id);
        toast.success(
          result.nextTask
            ? `Done. Next up: ${result.nextTask.title}`
            : 'Task completed. Nicely done.',
        );
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleSubtaskToggle = async (subtaskId: string) => {
    const nextSubtasks = task.subtasks.map((subtask) =>
      subtask.id === subtaskId
        ? { id: subtask.id, title: subtask.title, completed: !subtask.completed }
        : { id: subtask.id, title: subtask.title, completed: subtask.completed },
    );
    try {
      await update.mutateAsync({ id: task.id, subtasks: nextSubtasks });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <article
      className={cn(
        'card group relative overflow-hidden p-4 transition-all duration-200 hover:shadow-lift sm:p-5',
        isCompleted && 'bg-surface/70',
      )}
      aria-label={task.title}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-y-0 left-0 w-[3px]',
          isCompleted ? 'bg-success/50' : PRIORITY_BAR[task.priority],
        )}
      />

      <div className="flex items-start gap-3">
        {selectable ? (
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggleSelect?.()}
            aria-label={`Select task: ${task.title}`}
            className="mt-1.5 h-4 w-4 shrink-0 cursor-pointer accent-[rgb(var(--accent))]"
          />
        ) : null}
        <button
          type="button"
          onClick={() => void handleToggle()}
          disabled={busy}
          aria-label={isCompleted ? `Reopen task: ${task.title}` : `Complete task: ${task.title}`}
          aria-pressed={isCompleted}
          className={cn(
            'mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-all duration-200 disabled:opacity-50',
            isCompleted
              ? 'border-success bg-success text-white'
              : 'border-line-strong bg-surface text-transparent hover:border-accent hover:text-accent/50',
          )}
        >
          {isCompleted ? (
            <CircleCheck className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Circle className="h-3 w-3" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => onEdit(task)}
              className="min-w-0 text-left"
              title="Edit task"
            >
              <h3
                className={cn(
                  'break-words text-[14.5px] font-semibold leading-snug tracking-[-0.01em] text-ink transition-colors hover:text-accent',
                  isCompleted && 'text-muted line-through decoration-muted/50',
                )}
              >
                {task.title}
              </h3>
            </button>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => onEdit(task)}
                aria-label={`Edit task: ${task.title}`}
                title="Edit"
                className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface2 hover:text-ink"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onRequestDelete(task)}
                aria-label={`Delete task: ${task.title}`}
                title="Delete"
                className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-danger/10 hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {!compact && task.description ? (
            <p
              className={cn(
                'mt-1.5 line-clamp-2 whitespace-pre-line break-words text-[13px] leading-relaxed text-muted',
                isCompleted && 'opacity-70',
              )}
            >
              {task.description}
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Badge tone={isCompleted ? 'success' : PRIORITY_TONE[task.priority]} className="capitalize">
              {task.priority}
            </Badge>
            <Badge tone="outline" dotColor={category.color}>
              {category.label}
            </Badge>
            <Badge
              tone={overdue ? 'danger' : isCompleted ? 'neutral' : 'neutral'}
              className={cn(overdue && 'font-semibold')}
            >
              <CalendarClock className="h-3 w-3" aria-hidden="true" />
              {isCompleted
                ? task.completedOn
                  ? `Completed ${describeDue(task.completedOn, null, today, timeFormat)}`
                  : 'Completed'
                : describeDue(task.dueDate, task.dueTime, today, timeFormat)}
            </Badge>
            {task.recurrence !== 'none' ? (
              <Badge tone="accent">
                <Repeat className="h-3 w-3" aria-hidden="true" />
                {task.recurrence === 'weekdays'
                  ? 'Weekdays'
                  : task.recurrence === 'daily'
                    ? 'Daily'
                    : task.recurrence === 'weekly'
                      ? 'Weekly'
                      : 'Monthly'}
              </Badge>
            ) : null}
            {project ? (
              <Badge tone="outline" dotColor={project.color}>
                <FolderKanban className="h-3 w-3" aria-hidden="true" />
                {project.name}
              </Badge>
            ) : null}
            {task.dueTime && task.dueDate && !isCompleted ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {formatTimeValue(task.dueTime, timeFormat)}
              </span>
            ) : null}
            {task.estimateMinutes ? (
              <Badge tone="outline">Est. {formatMinutes(task.estimateMinutes)}</Badge>
            ) : null}
            {task.focusMinutes > 0 ? (
              <Badge
                tone={
                  task.estimateMinutes && task.focusMinutes > task.estimateMinutes
                    ? 'warning'
                    : 'success'
                }
              >
                <Clock className="h-3 w-3" aria-hidden="true" />
                {formatMinutes(task.focusMinutes)} focused
              </Badge>
            ) : null}
            {task.dependsOn.length > 0 ? (
              <Badge tone="neutral">
                <Link2 className="h-3 w-3" aria-hidden="true" />
                {task.dependsOn.length} dependenc{task.dependsOn.length === 1 ? 'y' : 'ies'}
              </Badge>
            ) : null}
          </div>

          {task.tags.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {task.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-medium text-muted"
                >
                  #{tag}
                </span>
              ))}
            </div>
          ) : null}

          {subtaskTotal > 0 ? (
            <div className="mt-3.5 rounded-xl border border-line bg-surface2/40 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setExpanded((value) => !value)}
                  aria-expanded={expanded}
                  className="flex min-w-0 items-center gap-2 text-left text-[12px] font-medium text-ink"
                >
                  <ChevronDown
                    className={cn(
                      'h-3.5 w-3.5 shrink-0 text-muted transition-transform duration-200',
                      expanded && 'rotate-180',
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    Subtasks · {subtaskDone}/{subtaskTotal}
                  </span>
                </button>
                <span className="tnum shrink-0 text-[11px] font-semibold text-accent">
                  {subtasksPercent}%
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface2">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-500"
                  style={{ width: `${subtasksPercent}%` }}
                />
              </div>

              {expanded ? (
                <ul className="mt-3 space-y-2 border-t border-line pt-2.5">
                  {task.subtasks.map((subtask) => (
                    <li key={subtask.id}>
                      <Checkbox
                        checked={subtask.completed}
                        onCheckedChange={() => void handleSubtaskToggle(subtask.id)}
                        disabled={update.isPending || isCompleted}
                        label={
                          <span
                            className={cn(
                              'text-[12.5px] leading-snug',
                              subtask.completed && 'text-muted line-through',
                            )}
                          >
                            {subtask.title}
                          </span>
                        }
                      />
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
