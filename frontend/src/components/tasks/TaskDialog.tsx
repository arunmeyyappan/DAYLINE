import { useEffect, useMemo, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import {
  CalendarClock,
  CheckSquare,
  Flag,
  FolderKanban,
  ListPlus,
  Plus,
  Repeat,
  Save,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Form';
import { CATEGORY_OPTIONS, PRIORITY_OPTIONS, RECURRENCE_OPTIONS } from '../../lib/constants';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../../lib/dates';
import { getErrorMessage, getFieldErrors } from '../../lib/api';
import {
  useCreateTask,
  useCreateTemplate,
  useProjects,
  useTasks,
  useUpdateTask,
} from '../../hooks/queries';
import type {
  Recurrence,
  Task,
  TaskCategory,
  TaskInputPayload,
  TaskPriority,
  TaskStage,
} from '../../types';

interface SubtaskDraft {
  key: string;
  id?: string;
  title: string;
  completed: boolean;
}

interface TaskDialogProps {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  defaults?: Partial<TaskInputPayload>;
  title?: string;
}

let draftKey = 0;
const nextDraftKey = () => {
  draftKey += 1;
  return `draft-${draftKey}`;
};

function buildInitialState(task: Task | null | undefined, defaults?: Partial<TaskInputPayload>) {
  return {
    title: task?.title ?? defaults?.title ?? '',
    description: task?.description ?? defaults?.description ?? '',
    dueDate: task?.dueDate ?? defaults?.dueDate ?? '',
    dueTime: task?.dueTime ?? defaults?.dueTime ?? '',
    priority: task?.priority ?? defaults?.priority ?? 'medium',
    category: task?.category ?? defaults?.category ?? 'personal',
    projectId: task?.projectId ?? defaults?.projectId ?? '',
    tags: task?.tags?.join(', ') ?? defaults?.tags?.join(', ') ?? '',
    reminderAt: toDateTimeLocalValue(task?.reminderAt ?? defaults?.reminderAt ?? null),
    recurrence: task?.recurrence ?? defaults?.recurrence ?? 'none',
    estimateMinutes: task?.estimateMinutes ? String(task.estimateMinutes) : '',
    stage: task?.stage ?? 'todo',
    dependsOn: task?.dependsOn ? [...task.dependsOn] : [],
    subtasks: (task?.subtasks ?? []).map((subtask) => ({
      key: subtask.id,
      id: subtask.id,
      title: subtask.title,
      completed: subtask.completed,
    })) as SubtaskDraft[],
  };
}

export function TaskDialog({ open, onClose, task, defaults, title }: TaskDialogProps) {
  const editing = Boolean(task);
  const { data: projects = [] } = useProjects();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const createTemplate = useCreateTemplate();
  const { data: allTasksPage } = useTasks({ view: 'all', limit: 100 }, open);
  const dependencyOptions = (allTasksPage?.items ?? []).filter(
    (candidate) => candidate.id !== task?.id,
  );

  const [form, setForm] = useState(() => buildInitialState(task, defaults));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [subtaskInput, setSubtaskInput] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(buildInitialState(task, defaults));
    setErrors({});
    setSubtaskInput('');
    setTemplateName('');
    setFormError(null);
    // Only re-initialise when the dialog opens or targets another task.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id, task?.updatedAt]);

  const saving = createTask.isPending || updateTask.isPending;

  const parsedTags = useMemo(
    () =>
      Array.from(
        new Set(
          form.tags
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean),
        ),
      ),
    [form.tags],
  );

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  };

  const addSubtask = () => {
    const value = subtaskInput.trim();
    if (!value) return;
    if (value.length > 200) {
      toast.error('Subtasks can be at most 200 characters.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      subtasks: [
        ...prev.subtasks,
        { key: nextDraftKey(), title: value, completed: false },
      ],
    }));
    setSubtaskInput('');
  };

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!form.title.trim()) nextErrors.title = 'Give your task a title.';
    else if (form.title.trim().length > 200) nextErrors.title = 'Keep the title under 200 characters.';
    if (form.dueTime && !form.dueDate) nextErrors.dueDate = 'Add a due date to use a due time.';
    if (form.description.length > 4000) nextErrors.description = 'Description is too long.';
    if (parsedTags.length > 10) nextErrors.tags = 'Use at most 10 tags.';
    if (parsedTags.some((tag) => tag.length > 24)) nextErrors.tags = 'Each tag must be 24 characters or fewer.';
    if (form.estimateMinutes) {
      const minutes = Number(form.estimateMinutes);
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
        nextErrors.estimateMinutes = 'Use between 1 and 1440 minutes.';
      }
    }
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: TaskInputPayload = {
      title: form.title.trim(),
      description: form.description.trim(),
      dueDate: form.dueDate || null,
      dueTime: form.dueDate && form.dueTime ? form.dueTime : null,
      priority: form.priority as TaskPriority,
      category: form.category as TaskCategory,
      projectId: form.projectId || null,
      tags: parsedTags,
      reminderAt: fromDateTimeLocalValue(form.reminderAt),
      recurrence: form.recurrence as Recurrence,
      estimateMinutes: form.estimateMinutes ? Number(form.estimateMinutes) : null,
      stage: form.stage as TaskStage,
      dependsOn: form.dependsOn,
      subtasks: form.subtasks.map((subtask) => ({
        ...(subtask.id ? { id: subtask.id } : {}),
        title: subtask.title,
        completed: subtask.completed,
      })),
    };

    try {
      if (task) {
        await updateTask.mutateAsync({ id: task.id, ...payload });
        toast.success('Task updated.');
      } else {
        await createTask.mutateAsync(payload);
        toast.success('Task added.');
      }
      onClose();
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (fieldErrors.length > 0) {
        setErrors(
          Object.fromEntries(fieldErrors.map((field) => [field.path, field.message])),
        );
      } else {
        setFormError(getErrorMessage(error));
      }
    }
  };

  const clearSchedule = () => {
    setForm((prev) => ({ ...prev, dueDate: '', dueTime: '', reminderAt: '' }));
  };

  const toggleDependency = (id: string) => {
    setForm((prev) => ({
      ...prev,
      dependsOn: prev.dependsOn.includes(id)
        ? prev.dependsOn.filter((dep) => dep !== id)
        : [...prev.dependsOn, id],
    }));
  };

  const handleSaveTemplate = async () => {
    const name = templateName.trim();
    if (!name) {
      toast.error('Give the template a name first.');
      return;
    }
    if (!form.title.trim()) {
      toast.error('Add a task title before saving a template.');
      return;
    }
    try {
      await createTemplate.mutateAsync({
        name,
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority as TaskPriority,
        category: form.category as TaskCategory,
        projectId: form.projectId || null,
        tags: parsedTags,
        estimateMinutes: form.estimateMinutes ? Number(form.estimateMinutes) : null,
        recurrence: form.recurrence as Recurrence,
        subtasks: form.subtasks.map((subtask) => ({ title: subtask.title })),
      });
      toast.success('Template saved.');
      setTemplateName('');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title ?? (editing ? 'Edit task' : 'Add a task')}
      description={
        editing
          ? 'Update the details, schedule or checklist for this task.'
          : 'Capture what needs doing. Only a title is required.'
      }
      icon={<CheckSquare className="h-5 w-5" />}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void handleSubmit()} loading={saving}>
            {editing ? 'Save changes' : 'Add task'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5 pt-1">
        {formError ? (
          <div
            role="alert"
            className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-[13px] font-medium leading-relaxed text-danger"
          >
            {formError}
          </div>
        ) : null}

        <Field label="Title" htmlFor="task-title" error={errors.title} required>
          <Input
            id="task-title"
            placeholder="e.g. Draft the project proposal"
            value={form.title}
            maxLength={200}
            aria-invalid={Boolean(errors.title)}
            onChange={(event) => update('title', event.target.value)}
            autoFocus
          />
        </Field>

        <Field label="Description" htmlFor="task-description" error={errors.description}>
          <Textarea
            id="task-description"
            placeholder="Add context, links or notes (optional)"
            value={form.description}
            maxLength={4000}
            onChange={(event) => update('description', event.target.value)}
          />
        </Field>

        <div className="rounded-2xl border border-line bg-surface2/40 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
              <CalendarClock className="h-4 w-4 text-accent" aria-hidden="true" />
              Schedule
            </p>
            {form.dueDate || form.dueTime || form.reminderAt ? (
              <button
                type="button"
                onClick={clearSchedule}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-medium text-muted transition-colors hover:bg-surface2 hover:text-ink"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                Clear
              </button>
            ) : null}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Due date" htmlFor="task-due-date" error={errors.dueDate}>
              <Input
                id="task-due-date"
                type="date"
                value={form.dueDate}
                aria-invalid={Boolean(errors.dueDate)}
                onChange={(event) => {
                  const value = event.target.value;
                  setForm((prev) => ({
                    ...prev,
                    dueDate: value,
                    dueTime: value ? prev.dueTime : '',
                  }));
                  setErrors((prev) => {
                    const next = { ...prev };
                    delete next.dueDate;
                    return next;
                  });
                }}
              />
            </Field>
            <Field label="Due time" htmlFor="task-due-time" hint={!form.dueDate ? 'Set a due date first.' : undefined}>
              <Input
                id="task-due-time"
                type="time"
                value={form.dueTime}
                disabled={!form.dueDate}
                onChange={(event) => update('dueTime', event.target.value)}
              />
            </Field>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field
              label="Reminder"
              htmlFor="task-reminder"
              hint="Fires while DAYLINE is open. Uses your local time."
            >
              <Input
                id="task-reminder"
                type="datetime-local"
                value={form.reminderAt}
                onChange={(event) => update('reminderAt', event.target.value)}
              />
            </Field>
            <Field label="Repeat" htmlFor="task-recurrence">
              <div className="relative">
                <Repeat
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <Select
                  id="task-recurrence"
                  className="pl-10"
                  value={form.recurrence}
                  onChange={(event) => update('recurrence', event.target.value as Recurrence)}
                >
                  {RECURRENCE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
            </Field>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Priority" htmlFor="task-priority">
            <div className="relative">
              <Flag
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Select
                id="task-priority"
                className="pl-10"
                value={form.priority}
                onChange={(event) => update('priority', event.target.value as TaskPriority)}
              >
                {PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
          </Field>
          <Field label="Category" htmlFor="task-category">
            <Select
              id="task-category"
              value={form.category}
              onChange={(event) => update('category', event.target.value as TaskCategory)}
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Project" htmlFor="task-project">
            <div className="relative">
              <FolderKanban
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Select
                id="task-project"
                className="pl-10"
                value={form.projectId}
                onChange={(event) => update('projectId', event.target.value)}
              >
                <option value="">No project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </Select>
            </div>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Estimate"
            htmlFor="task-estimate"
            error={errors.estimateMinutes}
            hint="Planned focus time in minutes."
          >
            <Input
              id="task-estimate"
              type="number"
              min={1}
              max={1440}
              placeholder="e.g. 45"
              value={form.estimateMinutes}
              aria-invalid={Boolean(errors.estimateMinutes)}
              onChange={(event) => update('estimateMinutes', event.target.value)}
            />
          </Field>
          <Field label="Board stage" htmlFor="task-stage">
            <Select
              id="task-stage"
              value={form.stage}
              onChange={(event) => update('stage', event.target.value as TaskStage)}
            >
              <option value="todo">To do</option>
              <option value="doing">In progress</option>
              <option value="done">Done</option>
            </Select>
          </Field>
        </div>

        {dependencyOptions.length > 0 ? (
          <div>
            <p className="label">Depends on</p>
            <p className="mt-0.5 text-[11.5px] text-muted">
              A task cannot be completed until its dependencies are done.
            </p>
            <div className="mt-2 max-h-36 space-y-1 overflow-y-auto rounded-xl border border-line bg-surface2/30 p-2">
              {dependencyOptions.map((candidate) => (
                <label
                  key={candidate.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[12.5px] text-ink hover:bg-surface"
                >
                  <input
                    type="checkbox"
                    checked={form.dependsOn.includes(candidate.id)}
                    onChange={() => toggleDependency(candidate.id)}
                    className="h-3.5 w-3.5 accent-[rgb(var(--accent))]"
                  />
                  <span className="min-w-0 flex-1 truncate">{candidate.title}</span>
                  <span className="text-[11px] text-muted">{candidate.status}</span>
                </label>
              ))}
            </div>
          </div>
        ) : null}

        <div className="rounded-2xl border border-line bg-surface2/30 p-3.5">
          <p className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
            <Save className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Reusable template
          </p>
          <div className="mt-2 flex gap-2">
            <Input
              aria-label="Template name"
              placeholder="Template name, e.g. Weekly review"
              value={templateName}
              maxLength={120}
              onChange={(event) => setTemplateName(event.target.value)}
            />
            <Button
              type="button"
              variant="secondary"
              className="shrink-0"
              loading={createTemplate.isPending}
              disabled={!templateName.trim()}
              onClick={() => void handleSaveTemplate()}
            >
              Save
            </Button>
          </div>
        </div>

        <Field
          label="Tags"
          htmlFor="task-tags"
          error={errors.tags}
          hint="Separate tags with commas — up to 10 tags."
        >
          <div className="relative">
            <Tag
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              id="task-tags"
              className="pl-10"
              placeholder="deep-work, writing, client"
              value={form.tags}
              aria-invalid={Boolean(errors.tags)}
              onChange={(event) => update('tags', event.target.value)}
            />
          </div>
          {parsedTags.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {parsedTags.slice(0, 10).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-medium text-muted"
                >
                  #{tag}
                </span>
              ))}
            </div>
          ) : null}
        </Field>

        <div>
          <label htmlFor="task-subtask-input" className="label">
            Subtasks
          </label>
          <div className="flex gap-2">
            <Input
              id="task-subtask-input"
              placeholder="Break this task into steps…"
              value={subtaskInput}
              maxLength={200}
              onChange={(event) => setSubtaskInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addSubtask();
                }
              }}
            />
            <Button
              variant="secondary"
              onClick={addSubtask}
              disabled={!subtaskInput.trim()}
              className="shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </Button>
          </div>

          {form.subtasks.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {form.subtasks.map((subtask, index) => (
                <li key={subtask.key} className="flex items-center gap-2.5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={subtask.completed}
                    aria-label={`Mark subtask "${subtask.title}" ${
                      subtask.completed ? 'not done' : 'done'
                    }`}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        subtasks: prev.subtasks.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, completed: !item.completed }
                            : item,
                        ),
                      }))
                    }
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border text-[10px] transition-colors ${
                      subtask.completed
                        ? 'border-accent bg-accent text-white dark:text-[#0d0b1a]'
                        : 'border-line bg-surface'
                    }`}
                  >
                    {subtask.completed ? '✓' : ''}
                  </button>
                  <Input
                    aria-label={`Subtask ${index + 1} title`}
                    value={subtask.title}
                    maxLength={200}
                    className={`h-9 text-[13px] ${
                      subtask.completed ? 'text-muted line-through' : ''
                    }`}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        subtasks: prev.subtasks.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, title: event.target.value }
                            : item,
                        ),
                      }))
                    }
                  />
                  <button
                    type="button"
                    aria-label={`Remove subtask "${subtask.title}"`}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        subtasks: prev.subtasks.filter((_, itemIndex) => itemIndex !== index),
                      }))
                    }
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
              <ListPlus className="h-3.5 w-3.5" aria-hidden="true" />
              No subtasks yet. Press Enter or Add to create one.
            </p>
          )}
        </div>
      </form>
    </Dialog>
  );
}
