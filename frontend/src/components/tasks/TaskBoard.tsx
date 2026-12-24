import { useState, type DragEvent } from 'react';
import toast from 'react-hot-toast';
import { Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Project, Task, TaskStage, TimeFormat } from '../../types';
import { CATEGORY_META, formatMinutes, formatTimeValue } from '../../lib/constants';
import { describeDue } from '../../lib/dates';
import { getErrorMessage } from '../../lib/api';
import { cn } from '../../lib/utils';
import {
  useCompleteTask,
  useReopenTask,
  useUpdateTask,
} from '../../hooks/queries';
import { Badge } from '../ui/Badge';

const COLUMNS: Array<{ stage: TaskStage; label: string; hint: string }> = [
  { stage: 'todo', label: 'To do', hint: 'Ready when you are' },
  { stage: 'doing', label: 'In progress', hint: 'Currently working on' },
  { stage: 'done', label: 'Done', hint: 'Completed recently' },
];

interface TaskBoardProps {
  tasks: Task[];
  projectMap: Map<string, Project>;
  today: string;
  timeFormat: TimeFormat;
  onEdit: (task: Task) => void;
  onRequestDelete: (task: Task) => void;
  onAddTask: () => void;
}

export function TaskBoard({
  tasks,
  projectMap,
  today,
  timeFormat,
  onEdit,
  onRequestDelete,
  onAddTask,
}: TaskBoardProps) {
  const updateTask = useUpdateTask();
  const completeTask = useCompleteTask();
  const reopenTask = useReopenTask();
  const [dragOver, setDragOver] = useState<TaskStage | null>(null);

  const moveTask = async (task: Task, stage: TaskStage) => {
    if (task.stage === stage) return;
    try {
      await updateTask.mutateAsync({ id: task.id, stage });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const toggleComplete = async (task: Task) => {
    try {
      if (task.status === 'completed') {
        await reopenTask.mutateAsync(task.id);
      } else {
        await completeTask.mutateAsync(task.id);
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>, stage: TaskStage) => {
    event.preventDefault();
    setDragOver(null);
    const taskId = event.dataTransfer.getData('text/task-id') || event.dataTransfer.getData('text/plain');
    const task = tasks.find((item) => item.id === taskId);
    if (task) void moveTask(task, stage);
  };

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      {COLUMNS.map((column) => {
        const columnTasks = tasks.filter((task) => task.stage === column.stage);
        return (
          <div
            key={column.stage}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(column.stage);
            }}
            onDragLeave={() => setDragOver((current) => (current === column.stage ? null : current))}
            onDrop={(event) => handleDrop(event, column.stage)}
            className={cn(
              'flex min-h-[180px] flex-col rounded-2xl border bg-surface2/25 p-3 transition-colors',
              dragOver === column.stage
                ? 'border-accent/60 bg-accent/[0.06]'
                : 'border-line',
            )}
          >
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <div>
                <h3 className="text-[13px] font-semibold text-ink">
                  {column.label}{' '}
                  <span className="text-muted">· {columnTasks.length}</span>
                </h3>
                <p className="text-[11px] text-muted">{column.hint}</p>
              </div>
              {column.stage === 'todo' ? (
                <button
                  type="button"
                  onClick={onAddTask}
                  aria-label="Add task"
                  title="Add task"
                  className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface2 hover:text-ink"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="flex flex-1 flex-col gap-2">
              {columnTasks.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-[12px] text-muted">
                  {column.stage === 'doing'
                    ? 'Drag a task here when you start it.'
                    : column.stage === 'done'
                      ? 'Completed tasks land here.'
                      : 'Nothing queued yet.'}
                </p>
              ) : (
                columnTasks.map((task) => {
                  const category = CATEGORY_META[task.category];
                  const project = task.projectId ? projectMap.get(task.projectId) : undefined;
                  const overdue =
                    task.status !== 'completed' &&
                    Boolean(task.dueDate) &&
                    task.dueDate! < today;
                  return (
                    <article
                      key={task.id}
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData('text/task-id', task.id);
                        event.dataTransfer.setData('text/plain', task.id);
                        event.dataTransfer.effectAllowed = 'move';
                      }}
                      className="group cursor-grab rounded-xl border border-line bg-surface p-3 shadow-soft transition-shadow hover:shadow-lift active:cursor-grabbing"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(task)}
                          className={cn(
                            'min-w-0 text-left text-[13px] font-semibold leading-snug text-ink hover:text-accent',
                            task.status === 'completed' && 'text-muted line-through',
                          )}
                        >
                          {task.title}
                        </button>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onEdit(task)}
                            aria-label={`Edit task: ${task.title}`}
                            className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-surface2 hover:text-ink"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete(task)}
                            aria-label={`Delete task: ${task.title}`}
                            className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge tone="outline" dotColor={category.color}>
                          {category.label}
                        </Badge>
                        <Badge tone={overdue ? 'danger' : 'neutral'}>
                          {task.dueDate
                            ? describeDue(task.dueDate, task.dueTime, today, timeFormat)
                            : 'No due date'}
                        </Badge>
                        {task.dueTime ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {formatTimeValue(task.dueTime, timeFormat)}
                          </span>
                        ) : null}
                      </div>

                      {task.estimateMinutes || task.focusMinutes > 0 || project ? (
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                          {project ? <span>{project.name}</span> : null}
                          {task.estimateMinutes ? (
                            <span>Est. {formatMinutes(task.estimateMinutes)}</span>
                          ) : null}
                          {task.focusMinutes > 0 ? (
                            <span>{formatMinutes(task.focusMinutes)} focused</span>
                          ) : null}
                        </div>
                      ) : null}

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2">
                        <button
                          type="button"
                          onClick={() => void toggleComplete(task)}
                          disabled={completeTask.isPending || reopenTask.isPending}
                          className="text-[11.5px] font-semibold text-accent hover:underline disabled:opacity-50"
                        >
                          {task.status === 'completed' ? 'Reopen' : 'Mark complete'}
                        </button>
                        <div className="flex gap-1">
                          {task.stage !== 'todo' ? (
                            <button
                              type="button"
                              onClick={() =>
                                void moveTask(
                                  task,
                                  task.stage === 'done' ? 'doing' : 'todo',
                                )
                              }
                              className="rounded-lg px-1.5 py-1 text-[11px] font-medium text-muted hover:bg-surface2 hover:text-ink"
                            >
                              ← Back
                            </button>
                          ) : null}
                          {task.stage !== 'done' ? (
                            <button
                              type="button"
                              onClick={() =>
                                void moveTask(
                                  task,
                                  task.stage === 'todo' ? 'doing' : 'done',
                                )
                              }
                              className="rounded-lg px-1.5 py-1 text-[11px] font-medium text-muted hover:bg-surface2 hover:text-ink"
                            >
                              {task.stage === 'todo' ? 'Start →' : 'Finish →'}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
