import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { Plus, SlidersHorizontal, LayoutGrid } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { useNow } from '../hooks/useNow';
import { useDeleteNote } from '../hooks/queries';
import { DEFAULT_WIDGETS, WIDGET_META } from '../lib/constants';
import { toDateKey, formatFullDate } from '../lib/dates';
import { firstName, cn } from '../lib/utils';
import { getErrorMessage } from '../lib/api';
import type { CalendarEvent, DashboardWidgetPreference, Note, WidgetId, WidgetSize } from '../types';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { TaskDialog } from '../components/tasks/TaskDialog';
import { EventDialog } from '../components/calendar/EventDialog';
import { NoteDialog } from '../components/notes/NoteDialog';
import { CustomizeDashboardDialog } from '../components/dashboard/CustomizeDashboardDialog';
import {
  GoalsWidget,
  MiniCalendarWidget,
  NotesWidget,
  ProductivityWidget,
  ProgressWidget,
  QuickActionsWidget,
  ScheduleWidget,
  SummaryWidget,
  TimerWidget,
  UpcomingWidget,
} from '../components/dashboard/DashboardWidgets';

interface EventDialogState {
  open: boolean;
  event: CalendarEvent | null;
  defaults?: { date?: string };
}

export default function OverviewPage() {
  const user = useAuthStore((state) => state.user);
  const settings = useAuthStore((state) => state.settings);
  const now = useNow(30_000);
  const today = toDateKey(new Date(now));
  const timeFormat = settings?.timeFormat ?? '24h';
  const clock = format(new Date(now), timeFormat === '12h' ? 'h:mm a' : 'HH:mm');
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const [taskOpen, setTaskOpen] = useState(false);
  const [eventDialog, setEventDialog] = useState<EventDialogState>({ open: false, event: null });
  const [noteDialog, setNoteDialog] = useState<{ open: boolean; note: Note | null }>({
    open: false,
    note: null,
  });
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);
  const deleteNote = useDeleteNote();

  const visibleWidgets = useMemo<DashboardWidgetPreference[]>(() => {
    const saved = settings?.dashboardWidgets;
    const source = saved && saved.length > 0 ? [...saved].sort((a, b) => a.order - b.order) : DEFAULT_WIDGETS;
    const seen = new Set<WidgetId>();
    const result: DashboardWidgetPreference[] = [];
    for (const widget of source) {
      if (!(widget.id in WIDGET_META) || seen.has(widget.id)) continue;
      seen.add(widget.id);
      if (widget.visible) result.push(widget);
    }
    return result;
  }, [settings?.dashboardWidgets]);

  const getWidgetColSpan = (size: WidgetSize): string => {
    switch (size) {
      case 'large': return 'sm:col-span-12 lg:col-span-8';
      case 'full': return 'sm:col-span-12';
      case 'small':
      case 'medium':
      default: return 'sm:col-span-6 lg:col-span-4';
    }
  };

  const openAddTask = () => setTaskOpen(true);
  const openAddEvent = () => setEventDialog({ open: true, event: null, defaults: { date: today } });
  const openEditEvent = (event: CalendarEvent) =>
    setEventDialog({ open: true, event, defaults: undefined });
  const openAddNote = () => setNoteDialog({ open: true, note: null });
  const openEditNote = (note: Note) => setNoteDialog({ open: true, note });

  const handleDeleteNote = async () => {
    if (!noteToDelete) return;
    try {
      await deleteNote.mutateAsync(noteToDelete.id);
      toast.success('Note deleted.');
      setNoteToDelete(null);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const renderWidget = (widget: DashboardWidgetPreference) => {
    const { id, size } = widget;
    const colSpan = getWidgetColSpan(size ?? 'medium');
    const content = (() => {
      switch (id) {
        case 'progress':
          return <ProgressWidget today={today} onAddTask={openAddTask} />;
        case 'schedule':
          return <ScheduleWidget today={today} onAddEvent={openAddEvent} onEditEvent={openEditEvent} />;
        case 'timer':
          return <TimerWidget />;
        case 'productivity':
          return <ProductivityWidget today={today} />;
        case 'upcoming':
          return <UpcomingWidget today={today} onAddEvent={openAddEvent} onEditEvent={openEditEvent} />;
        case 'quickActions':
          return (
            <QuickActionsWidget
              onAddTask={openAddTask}
              onAddEvent={openAddEvent}
              onAddNote={openAddNote}
              onCustomize={() => setCustomizeOpen(true)}
            />
          );
        case 'summary':
          return <SummaryWidget today={today} />;
        case 'notes':
          return (
            <NotesWidget
              onAddNote={openAddNote}
              onEditNote={openEditNote}
              onRequestDelete={setNoteToDelete}
            />
          );
        case 'miniCalendar':
          return <MiniCalendarWidget today={today} />;
        case 'goals':
          return <GoalsWidget today={today} />;
        default:
          return null;
      }
    })();
    return content ? (
      <div key={id} className={cn('min-w-0 [&>*]:h-full', colSpan)}>
        {content}
      </div>
    ) : null;
  };

  return (
    <div>
      <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
            <span>{formatFullDate(today)}</span>
            <span aria-hidden="true" className="text-muted/50">
              ·
            </span>
            <span className="tnum normal-case tracking-normal text-muted">{clock}</span>
          </p>
          <h1 className="mt-1.5 text-balance text-[28px] font-semibold leading-tight tracking-[-0.035em] text-ink sm:text-[34px]">
            {greeting}
            {user ? `, ${firstName(user.name)}` : ''}.
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">
            {visibleWidgets.length > 0
              ? "Here's your day at a glance — progress, schedule and focus in one calm place."
              : 'Your dashboard is empty. Choose which widgets to show to make it yours.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setCustomizeOpen(true)}>
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Customize
          </Button>
          <Button onClick={openAddTask}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add task
          </Button>
        </div>
      </header>

      {visibleWidgets.length === 0 ? (
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent/10 text-accent">
            <LayoutGrid className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[16px] font-semibold text-ink">No widgets are visible</h2>
          <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">
            Head to Customize to switch widgets back on and arrange the dashboard
            around how you work.
          </p>
          <Button className="mt-5" onClick={() => setCustomizeOpen(true)}>
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Customize dashboard
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          {visibleWidgets.map(renderWidget)}
        </div>
      )}

      <p className="mt-6 text-center text-[11.5px] text-muted/80 lg:hidden">
        Tip: use Customize to show, hide and reorder these widgets.
      </p>

      <TaskDialog
        open={taskOpen}
        onClose={() => setTaskOpen(false)}
        defaults={{ dueDate: today }}
        title="Add a task for today"
      />

      <EventDialog
        open={eventDialog.open}
        event={eventDialog.event}
        defaults={eventDialog.defaults}
        onClose={() => setEventDialog({ open: false, event: null })}
      />

      <NoteDialog
        open={noteDialog.open}
        note={noteDialog.note}
        onClose={() => setNoteDialog({ open: false, note: null })}
      />

      <CustomizeDashboardDialog open={customizeOpen} onClose={() => setCustomizeOpen(false)} />

      <ConfirmDialog
        open={Boolean(noteToDelete)}
        onClose={() => setNoteToDelete(null)}
        onConfirm={() => void handleDeleteNote()}
        title="Delete this note?"
        description={
          noteToDelete
            ? `"${noteToDelete.title || noteToDelete.content.slice(0, 40)}${
                !noteToDelete.title && noteToDelete.content.length > 40 ? '…' : ''
              }" will be permanently removed.`
            : 'This note will be permanently removed.'
        }
        confirmLabel="Delete note"
        loading={deleteNote.isPending}
      />
    </div>
  );
}