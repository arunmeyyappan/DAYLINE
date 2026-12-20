import { useEffect, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import {
  BellRing,
  CalendarDays,
  Clock,
  MapPin,
  Trash2,
} from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Form';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { CATEGORY_OPTIONS, REMINDER_OPTIONS } from '../../lib/constants';
import { addDaysKey, todayKey } from '../../lib/dates';
import { getErrorMessage, getFieldErrors } from '../../lib/api';
import {
  useCreateEvent,
  useDeleteEvent,
  useUpdateEvent,
} from '../../hooks/queries';
import type { CalendarEvent, EventInputPayload, TaskCategory } from '../../types';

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
  startTime: string;
  endTime: string;
  location: string;
  category: TaskCategory;
  reminderMinutes: string;
}

function addHour(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  const next = (hours + 1) * 60 + (minutes || 0);
  if (next >= 24 * 60) return '23:59';
  const h = Math.floor(next / 60);
  const m = next % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function initialState(event: CalendarEvent | null | undefined, defaults?: EventDialogProps['defaults']): FormState {
  const startTime = event?.startTime ?? defaults?.startTime ?? '09:00';
  return {
    title: event?.title ?? '',
    description: event?.description ?? '',
    date: event?.date ?? defaults?.date ?? todayKey(),
    startTime,
    endTime: event?.endTime ?? defaults?.endTime ?? addHour(startTime),
    location: event?.location ?? '',
    category: event?.category ?? 'work',
    reminderMinutes:
      event?.reminderMinutes !== null && event?.reminderMinutes !== undefined
        ? String(event.reminderMinutes)
        : '10',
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

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = async (submitEvent?: FormEvent) => {
    submitEvent?.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!form.title.trim()) nextErrors.title = 'Give your event a title.';
    if (!form.date) nextErrors.date = 'Pick a date.';
    if (!form.startTime) nextErrors.startTime = 'Pick a start time.';
    if (!form.endTime) nextErrors.endTime = 'Pick an end time.';
    if (form.startTime && form.endTime && form.endTime <= form.startTime) {
      nextErrors.endTime = 'The end time must be after the start time.';
    }
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: EventInputPayload = {
      title: form.title.trim(),
      description: form.description.trim(),
      date: form.date,
      startTime: form.startTime,
      endTime: form.endTime,
      location: form.location.trim(),
      category: form.category,
      reminderMinutes: form.reminderMinutes === '' ? null : Number(form.reminderMinutes),
    };

    try {
      if (event) {
        await updateEvent.mutateAsync({ id: event.id, ...payload });
        toast.success('Event updated.');
      } else {
        await createEvent.mutateAsync(payload);
        toast.success('Event added to your calendar.');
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
      toast.success('Event deleted.');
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
            ? 'Adjust the time, place or reminder for this event.'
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
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Date" htmlFor="event-date" error={errors.date}>
                <Input
                  id="event-date"
                  type="date"
                  value={form.date}
                  aria-invalid={Boolean(errors.date)}
                  onChange={(changeEvent) => update('date', changeEvent.target.value)}
                />
              </Field>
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
            <div className="mt-3 flex flex-wrap gap-1.5">
              {quickDates.map((quick) => (
                <button
                  key={quick.label}
                  type="button"
                  onClick={() => update('date', quick.value)}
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
        title="Delete this event?"
        description={
          event
            ? `"${event.title}" will be permanently removed from your calendar.`
            : 'This event will be permanently removed.'
        }
        confirmLabel="Delete event"
        loading={deleteEvent.isPending}
      />
    </>
  );
}
