import { useEffect, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import {
  BellRing,
  CalendarDays,
  Clock,
  Info,
  MapPin,
  Repeat,
  Trash2,
} from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Field, Input, Select, Switch, Textarea } from '../ui/Form';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import {
  CATEGORY_OPTIONS,
  RECURRENCE_OPTIONS,
  REMINDER_OPTIONS,
} from '../../lib/constants';
import { addDaysKey, todayKey } from '../../lib/dates';
import { getErrorMessage, getFieldErrors } from '../../lib/api';
import {
  useCreateEvent,
  useDeleteEvent,
  useUpdateEvent,
} from '../../hooks/queries';
import type {
  CalendarEvent,
  EventInputPayload,
  Recurrence,
  TaskCategory,
} from '../../types';

interface EventDialogProps {
  open: boolean;
  onClose: () => void;
  event?: CalendarEvent | null;
  defaults?: { date?: string; startTime?: string; endTime?: string };
}

interface FormState {
  title: string;
  description: string;
  date: string;
  endDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location: string;
  category: TaskCategory;
  reminderMinutes: string;
  recurrence: Recurrence;
  recurrenceEndDate: string;
}

function addHour(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  const next = (hours + 1) * 60 + (minutes || 0);
  if (next >= 24 * 60) return '23:59';
  const h = Math.floor(next / 60);
  const m = next % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function initialState(
  event: CalendarEvent | null | undefined,
  defaults?: EventDialogProps['defaults'],
): FormState {
  const startTime =
    event?.allDay ? '09:00' : event?.startTime ?? defaults?.startTime ?? '09:00';
  const allDay = event?.allDay ?? false;
  // Recurring occurrences are virtual copies: edit the underlying series.
  const seriesDate =
    event?.isRecurringOccurrence && event.seriesDate ? event.seriesDate : event?.date;
  const seriesEndDate = event?.isRecurringOccurrence
    ? event.seriesEndDate ?? null
    : event?.endDate ?? null;
  return {
    title: event?.title ?? '',
    description: event?.description ?? '',
    date: seriesDate ?? defaults?.date ?? todayKey(),
    endDate: seriesEndDate ?? '',
    startTime,
    endTime: event?.allDay
      ? '10:00'
      : event?.endTime ?? defaults?.endTime ?? addHour(startTime),
    allDay,
    location: event?.location ?? '',
    category: event?.category ?? 'work',
    reminderMinutes:
      event?.reminderMinutes !== null && event?.reminderMinutes !== undefined
        ? String(event.reminderMinutes)
        : '10',
    recurrence: event?.recurrence ?? 'none',
    recurrenceEndDate: event?.recurrenceEndDate ?? '',
  };
}

export function EventDialog({ open, onClose, event, defaults }: EventDialogProps) {
  const editing = Boolean(event);
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const deleteEvent = useDeleteEvent();

  const [form, setForm] = useState<FormState>(() => initialState(event, defaults));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(initialState(event, defaults));
    setErrors({});
    setFormError(null);
    setConfirmDelete(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?.id, event?.updatedAt]);

  const saving = createEvent.isPending || updateEvent.isPending;
  const editingSeries = Boolean(editing && form.recurrence !== 'none');

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const toggleAllDay = (value: boolean) => {
    setForm((prev) => {
      if (value) return { ...prev, allDay: true };
      const timesAreFullDay = prev.startTime === '00:00' && prev.endTime === '23:59';
      return timesAreFullDay
        ? { ...prev, allDay: false, startTime: '09:00', endTime: '10:00' }
        : { ...prev, allDay: false };
    });
    setErrors((prev) => {
      const next = { ...prev };
      delete next.startTime;
      delete next.endTime;
      return next;
    });
  };

  const handleSubmit = async (submitEvent?: FormEvent) => {
    submitEvent?.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!form.title.trim()) nextErrors.title = 'Give your event a title.';
    if (!form.date) nextErrors.date = 'Pick a date.';
    if (!form.allDay) {
      if (!form.startTime) nextErrors.startTime = 'Pick a start time.';
      if (!form.endTime) nextErrors.endTime = 'Pick an end time.';
      if (form.startTime && form.endTime && form.endTime <= form.startTime) {
        nextErrors.endTime = 'The end time must be after the start time.';
      }
    }
    if (form.endDate && form.date && form.endDate < form.date) {
      nextErrors.endDate = 'The end date must be on or after the start date.';
    }
    if (
      form.recurrence !== 'none' &&
      form.recurrenceEndDate &&
      form.date &&
      form.recurrenceEndDate < form.date
    ) {
      nextErrors.recurrenceEndDate =
        'The repeat end date must be on or after the start date.';
    }
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: EventInputPayload = {
      title: form.title.trim(),
      description: form.description.trim(),
      date: form.date,
      endDate: form.endDate && form.endDate > form.date ? form.endDate : null,
      startTime: form.allDay ? '00:00' : form.startTime,
      endTime: form.allDay ? '23:59' : form.endTime,
      allDay: form.allDay,
      location: form.location.trim(),
      category: form.category,
      reminderMinutes: form.reminderMinutes === '' ? null : Number(form.reminderMinutes),
      recurrence: form.recurrence,
      recurrenceEndDate:
        form.recurrence === 'none' ? null : form.recurrenceEndDate || null,
    };

    try {
      if (event) {
        await updateEvent.mutateAsync({ id: event.id, ...payload });
        toast.success(
          editingSeries ? 'Repeating series updated.' : 'Event updated.',
        );
      } else {
        await createEvent.mutateAsync(payload);
        toast.success(
          form.recurrence !== 'none'
            ? 'Repeating event added to your calendar.'
            : 'Event added to your calendar.',
        );
      }
      onClose();
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (fieldErrors.length > 0) {
        setErrors(Object.fromEntries(fieldErrors.map((field) => [field.path, field.message])));
      } else {
        setFormError(getErrorMessage(error));
      }
    }
  };

  const handleDelete = async () => {
    if (!event) return;
    try {
      await deleteEvent.mutateAsync(event.id);
      setConfirmDelete(false);
      toast.success(
        editingSeries ? 'Repeating series deleted.' : 'Event deleted.',
      );
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const quickDates: Array<{ label: string; value: string }> = [
    { label: 'Today', value: todayKey() },
    { label: 'Tomorrow', value: addDaysKey(todayKey(), 1) },
    { label: 'Next week', value: addDaysKey(todayKey(), 7) },
  ];

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title={editing ? 'Edit event' : 'Add event'}
        description={
          editing
            ? 'Adjust the time, place, repeat pattern or reminder for this event.'
            : 'Block time on your calendar so it actually happens.'
        }
        icon={<CalendarDays className="h-5 w-5" />}
        size="lg"
        footer={
          <>
            {editing ? (
              <Button
                variant="danger-ghost"
                onClick={() => setConfirmDelete(true)}
                disabled={saving}
                className="sm:mr-auto"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Delete
              </Button>
            ) : null}
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void handleSubmit()} loading={saving}>
              {editing ? 'Save changes' : 'Add event'}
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

          {event?.isRecurringOccurrence ? (
            <div className="flex items-start gap-2 rounded-xl border border-accent/25 bg-accent/[0.07] px-3.5 py-3 text-[12.5px] leading-relaxed text-ink/85">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>
                This is part of a repeating series. Changes and deletions apply to every
                occurrence in the series.
              </span>
            </div>
          ) : null}

          <Field label="Title" htmlFor="event-title" error={errors.title} required>
            <Input
              id="event-title"
              placeholder="e.g. Design review with the team"
              value={form.title}
              maxLength={200}
              autoFocus
              aria-invalid={Boolean(errors.title)}
              onChange={(changeEvent) => update('title', changeEvent.target.value)}
            />
          </Field>

          <Field label="Description" htmlFor="event-description" error={errors.description}>
            <Textarea
              id="event-description"
              placeholder="Agenda, links or anything worth remembering (optional)"
              value={form.description}
              maxLength={4000}
              onChange={(changeEvent) => update('description', changeEvent.target.value)}
            />
          </Field>

          <div className="rounded-2xl border border-line bg-surface2/40 p-4">
            <p className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-ink">
              <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
              When
            </p>

            <div className="mb-3 rounded-xl border border-line bg-surface px-3 py-2.5">
              <Switch
                id="event-all-day"
                checked={form.allDay}
                onCheckedChange={toggleAllDay}
                label="All day"
                description="Shows as a full-day block in the all-day strip and month view."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Starts on" htmlFor="event-date" error={errors.date}>
                <Input
                  id="event-date"
                  type="date"
                  value={form.date}
                  aria-invalid={Boolean(errors.date)}
                  onChange={(changeEvent) => {
                    const value = changeEvent.target.value;
                    setForm((prev) => ({
                      ...prev,
                      date: value,
                      endDate:
                        prev.endDate && value && prev.endDate < value ? '' : prev.endDate,
                      recurrenceEndDate:
                        prev.recurrenceEndDate && value && prev.recurrenceEndDate < value
                          ? ''
                          : prev.recurrenceEndDate,
                    }));
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.date;
                      delete next.endDate;
                      delete next.recurrenceEndDate;
                      return next;
                    });
                  }}
                />
              </Field>
              <Field
                label="Ends on (optional)"
                htmlFor="event-end-date"
                error={errors.endDate}
                hint="Leave empty for a single-day event."
              >
                <Input
                  id="event-end-date"
                  type="date"
                  value={form.endDate}
                  min={form.date || undefined}
                  aria-invalid={Boolean(errors.endDate)}
                  onChange={(changeEvent) => update('endDate', changeEvent.target.value)}
                />
              </Field>
            </div>

            {!form.allDay ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Starts" htmlFor="event-start" error={errors.startTime}>
                  <Input
                    id="event-start"
                    type="time"
                    value={form.startTime}
                    aria-invalid={Boolean(errors.startTime)}
                    onChange={(changeEvent) => {
                      const value = changeEvent.target.value;
                      setForm((prev) => ({
                        ...prev,
                        startTime: value,
                        endTime:
                          prev.endTime <= value || prev.endTime === addHour(prev.startTime)
                            ? addHour(value)
                            : prev.endTime,
                      }));
                      setErrors((prev) => {
                        const next = { ...prev };
                        delete next.startTime;
                        delete next.endTime;
                        return next;
                      });
                    }}
                  />
                </Field>
                <Field label="Ends" htmlFor="event-end" error={errors.endTime}>
                  <Input
                    id="event-end"
                    type="time"
                    value={form.endTime}
                    aria-invalid={Boolean(errors.endTime)}
                    onChange={(changeEvent) => update('endTime', changeEvent.target.value)}
                  />
                </Field>
              </div>
            ) : (
              <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
                All-day events cover the whole day and can span multiple days with the end
                date above.
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-1.5">
              {quickDates.map((quick) => (
                <button
                  key={quick.label}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      date: quick.value,
                      endDate:
                        prev.endDate && prev.endDate < quick.value ? '' : prev.endDate,
                      recurrenceEndDate:
                        prev.recurrenceEndDate && prev.recurrenceEndDate < quick.value
                          ? ''
                          : prev.recurrenceEndDate,
                    }))
                  }
                  className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    form.date === quick.value
                      ? 'border-accent/40 bg-accent/10 text-accent'
                      : 'border-line bg-surface text-muted hover:text-ink'
                  }`}
                >
                  {quick.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface2/40 p-4">
            <p className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-ink">
              <Repeat className="h-4 w-4 text-accent" aria-hidden="true" />
              Repeat
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Frequency" htmlFor="event-recurrence">
                <Select
                  id="event-recurrence"
                  value={form.recurrence}
                  onChange={(changeEvent) =>
                    update('recurrence', changeEvent.target.value as Recurrence)
                  }
                >
                  {RECURRENCE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
              {form.recurrence !== 'none' ? (
                <Field
                  label="Repeat until (optional)"
                  htmlFor="event-recurrence-end"
                  error={errors.recurrenceEndDate}
                  hint="Leave empty to repeat indefinitely."
                >
                  <Input
                    id="event-recurrence-end"
                    type="date"
                    value={form.recurrenceEndDate}
                    min={form.date || undefined}
                    aria-invalid={Boolean(errors.recurrenceEndDate)}
                    onChange={(changeEvent) =>
                      update('recurrenceEndDate', changeEvent.target.value)
                    }
                  />
                </Field>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Location" htmlFor="event-location" error={errors.location}>
              <div className="relative">
                <MapPin
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <Input
                  id="event-location"
                  className="pl-10"
                  placeholder="Room, address or link"
                  value={form.location}
                  maxLength={200}
                  onChange={(changeEvent) => update('location', changeEvent.target.value)}
                />
              </div>
            </Field>
            <Field label="Category" htmlFor="event-category">
              <Select
                id="event-category"
                value={form.category}
                onChange={(changeEvent) => update('category', changeEvent.target.value as TaskCategory)}
              >
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field
            label="Reminder"
            htmlFor="event-reminder"
            hint="Reminders appear as an in-app notification while DAYLINE is open."
          >
            <div className="relative">
              <BellRing
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Select
                id="event-reminder"
                className="pl-10"
                value={form.reminderMinutes}
                onChange={(changeEvent) => update('reminderMinutes', changeEvent.target.value)}
              >
                {REMINDER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
          </Field>
        </form>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
        title={editingSeries ? 'Delete this repeating event?' : 'Delete this event?'}
        description={
          event
            ? editingSeries
              ? `"${event.title}" and every occurrence in its repeating series will be permanently removed from your calendar.`
              : `"${event.title}" will be permanently removed from your calendar.`
            : 'This event will be permanently removed.'
        }
        confirmLabel={editingSeries ? 'Delete series' : 'Delete event'}
        loading={deleteEvent.isPending}
      />
    </>
  );
}
