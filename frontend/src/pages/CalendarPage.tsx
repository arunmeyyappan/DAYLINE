import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { useNow } from '../hooks/useNow';
import { useEvents, useTasks } from '../hooks/queries';
import {
  addDaysKey,
  addMonthsKey,
  formatDay,
  formatFullDate,
  formatLongDate,
  formatMonthYear,
  isSameMonthKey,
  monthGrid,
  parseDateKey,
  todayKey,
  weekDays,
  weekdayLabels,
} from '../lib/dates';
import { CATEGORY_META, formatTimeRange, formatTimeValue } from '../lib/constants';
import { cn } from '../lib/utils';
import type { CalendarEvent, TimeFormat } from '../types';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { CardHeader } from '../components/ui/Card';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Skeleton } from '../components/ui/Skeleton';
import { EventDialog } from '../components/calendar/EventDialog';
import {
  DaySummaryStrip,
  DayTimeline,
} from '../components/calendar/DayTimeline';

type CalendarView = 'month' | 'week' | 'day';

const VIEW_OPTIONS: Array<{ value: CalendarView; label: string }> = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' },
];

interface EventDialogState {
  open: boolean;
  event: CalendarEvent | null;
  defaults?: { date?: string; startTime?: string; endTime?: string };
}

function groupByDate(events: CalendarEvent[]): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const list = map.get(event.date);
    if (list) list.push(event);
    else map.set(event.date, [event]);
  }
  for (const list of map.values()) {
    list.sort((a, b) => a.startTime.localeCompare(b.startTime) || a.endTime.localeCompare(b.endTime));
  }
  return map;
}

function isValidDateKey(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = parseDateKey(value);
  return !Number.isNaN(parsed.getTime());
}

/* -------------------------------------------------------------------------- */
/* Month view                                                                 */
/* -------------------------------------------------------------------------- */

interface MonthViewProps {
  cursorDate: string;
  selectedDate: string;
  today: string;
  weekStartsOn: 0 | 1;
  timeFormat: TimeFormat;
  eventsByDate: Map<string, CalendarEvent[]>;
  onSelectDate: (key: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onAddEventFor: (date: string) => void;
}

function MonthView({
  cursorDate,
  selectedDate,
  today,
  weekStartsOn,
  timeFormat,
  eventsByDate,
  onSelectDate,
  onEditEvent,
  onAddEventFor,
}: MonthViewProps) {
  const cells = useMemo(() => monthGrid(cursorDate, weekStartsOn), [cursorDate, weekStartsOn]);

  return (
    <div className="card p-2 sm:p-3" role="grid" aria-label={`Month view for ${formatMonthYear(cursorDate)}`}>
      <div className="grid grid-cols-7 gap-1 pb-1" role="row">
        {weekdayLabels(weekStartsOn).map((label) => (
          <div
            key={label}
            role="columnheader"
            className="py-1.5 text-center text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted"
          >
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          const events = eventsByDate.get(cell.key) ?? [];
          const isToday = cell.key === today;
          const isSelected = cell.key === selectedDate;
          return (
            <div
              key={cell.key}
              role="gridcell"
              aria-selected={isSelected}
              className={cn(
                'group relative flex min-h-[82px] min-w-0 flex-col rounded-xl border p-1 transition-colors sm:min-h-[112px] sm:p-1.5',
                cell.inMonth ? 'border-line bg-surface' : 'border-transparent bg-surface2/30',
                isSelected && 'border-accent/50 bg-accent/[0.06] ring-1 ring-accent/25',
                isToday && !isSelected && 'border-accent/30',
              )}
            >
              <button
                type="button"
                onClick={() => onSelectDate(cell.key)}
                aria-pressed={isSelected}
                aria-label={`Select ${formatFullDate(cell.key)}${
                  events.length > 0
                    ? `, ${events.length} event${events.length === 1 ? '' : 's'}`
                    : ''
                }`}
                className="absolute inset-0 z-0 rounded-xl focus-visible:ring-2 focus-visible:ring-accent"
              />

              <div className="pointer-events-none relative z-10 flex items-center justify-between gap-1">
                <span
                  className={cn(
                    'tnum grid h-6 w-6 place-items-center rounded-full text-[12px] font-semibold sm:h-7 sm:w-7 sm:text-[13px]',
                    isToday
                      ? 'bg-accent text-white shadow-[0_6px_14px_-6px_rgb(var(--accent)/0.9)] dark:text-[#0d0b1a]'
                      : cell.inMonth
                        ? isSelected
                          ? 'text-accent'
                          : 'text-ink'
                        : 'text-muted/60',
                  )}
                >
                  {cell.day}
                </span>
                {events.length > 0 ? (
                  <span className="tnum text-[9.5px] font-semibold text-muted sm:hidden">
                    {events.length}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={(clickEvent) => {
                    clickEvent.stopPropagation();
                    onAddEventFor(cell.key);
                  }}
                  aria-label={`Add event on ${formatLongDate(cell.key)}`}
                  title="Add event"
                  className="pointer-events-auto hidden h-6 w-6 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-surface2 hover:text-accent group-hover:grid group-focus-within:grid"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="pointer-events-none relative z-10 mt-1 flex flex-1 flex-col gap-[3px] overflow-hidden">
                {events.slice(0, 2).map((event) => {
                  const color = CATEGORY_META[event.category].color;
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={(clickEvent) => {
                        clickEvent.stopPropagation();
                        onEditEvent(event);
                      }}
                      title={`${formatTimeRange(event.startTime, event.endTime, timeFormat)} · ${event.title}`}
                      className="pointer-events-auto flex w-full min-w-0 items-center gap-1 rounded-md px-1 py-[3px] text-left transition-colors hover:brightness-95"
                      style={{ backgroundColor: `${color}1c` }}
                    >
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <span className="hidden shrink-0 text-[10px] font-semibold text-ink sm:inline">
                        {formatTimeValue(event.startTime, timeFormat)}
                      </span>
                      <span className="min-w-0 truncate text-[10.5px] font-medium text-ink">
                        {event.title}
                      </span>
                    </button>
                  );
                })}
                {events.length > 2 ? (
                  <span className="px-1 text-[10px] font-semibold text-muted">
                    +{events.length - 2} more
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Week view                                                                  */
/* -------------------------------------------------------------------------- */

interface WeekViewProps {
  days: string[];
  selectedDate: string;
  today: string;
  timeFormat: TimeFormat;
  eventsByDate: Map<string, CalendarEvent[]>;
  onSelectDate: (key: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onAddEventFor: (date: string) => void;
}

function WeekView({
  days,
  selectedDate,
  today,
  timeFormat,
  eventsByDate,
  onSelectDate,
  onEditEvent,
  onAddEventFor,
}: WeekViewProps) {
  return (
    <div className="card overflow-x-auto p-3 sm:p-4">
      <div className="grid min-w-[840px] grid-cols-7 gap-2">
        {days.map((day) => {
          const events = eventsByDate.get(day) ?? [];
          const isToday = day === today;
          const isSelected = day === selectedDate;
          return (
            <div
              key={day}
              className={cn(
                'flex min-h-[340px] min-w-0 flex-col rounded-2xl border p-2 transition-colors',
                isSelected
                  ? 'border-accent/50 bg-accent/[0.05]'
                  : 'border-line bg-surface2/20',
              )}
            >
              <button
                type="button"
                onClick={() => onSelectDate(day)}
                aria-pressed={isSelected}
                aria-label={`Select ${formatFullDate(day)}, ${events.length} event${events.length === 1 ? '' : 's'}`}
                className="flex flex-col items-center rounded-xl px-2 py-1.5 transition-colors hover:bg-surface2"
              >
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                  {formatDay(day, 'EEE')}
                </span>
                <span
                  className={cn(
                    'tnum mt-1 grid h-8 w-8 place-items-center rounded-full text-[15px] font-semibold',
                    isToday
                      ? 'bg-accent text-white shadow-[0_6px_14px_-6px_rgb(var(--accent)/0.9)] dark:text-[#0d0b1a]'
                      : isSelected
                        ? 'bg-accent/15 text-accent'
                        : 'text-ink',
                  )}
                >
                  {formatDay(day, 'd')}
                </span>
                <span className="mt-1 text-[10.5px] text-muted">
                  {events.length === 0 ? 'No events' : `${events.length} event${events.length === 1 ? '' : 's'}`}
                </span>
              </button>

              <div className="mt-2 flex flex-1 flex-col gap-1.5">
                {events.map((event) => {
                  const color = CATEGORY_META[event.category].color;
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => onEditEvent(event)}
                      title={`Edit ${event.title}`}
                      className="rounded-xl border p-2 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-soft"
                      style={{
                        backgroundColor: `${color}14`,
                        borderColor: `${color}33`,
                        borderLeft: `3px solid ${color}`,
                      }}
                    >
                      <span className="tnum block text-[10.5px] font-semibold" style={{ color }}>
                        {formatTimeValue(event.startTime, timeFormat)}
                        {event.endTime ? ` – ${formatTimeValue(event.endTime, timeFormat)}` : ''}
                      </span>
                      <span className="mt-0.5 block break-words text-[12px] font-semibold leading-snug text-ink">
                        {event.title}
                      </span>
                      {event.location ? (
                        <span className="mt-0.5 block truncate text-[10.5px] text-muted">
                          {event.location}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onAddEventFor(day)}
                className="mt-2 flex items-center justify-center gap-1 rounded-xl border border-dashed border-line py-1.5 text-[11.5px] font-medium text-muted transition-colors hover:border-accent/40 hover:text-accent"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add event
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function CalendarPage() {
  const [searchParams] = useSearchParams();
  const settings = useAuthStore((state) => state.settings);
  const weekStartsOn: 0 | 1 = settings?.weekStartsOn === 0 ? 0 : 1;
  const timeFormat: TimeFormat = settings?.timeFormat ?? '24h';

  const now = useNow(60_000);
  const today = toDateKeySafe(now);
  const requestedDate = searchParams.get('date');
  const initialDate = isValidDateKey(requestedDate) ? requestedDate : today;

  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [cursorDate, setCursorDate] = useState(initialDate);
  const [viewMode, setViewMode] = useState<CalendarView>('month');
  const [eventDialog, setEventDialog] = useState<EventDialogState>({ open: false, event: null });

  const range = useMemo(() => {
    if (viewMode === 'month') {
      const cells = monthGrid(cursorDate, weekStartsOn);
      return { from: cells[0].key, to: cells[cells.length - 1].key };
    }
    if (viewMode === 'week') {
      const days = weekDays(selectedDate, weekStartsOn);
      return { from: days[0], to: days[6] };
    }
    return { from: selectedDate, to: selectedDate };
  }, [viewMode, cursorDate, selectedDate, weekStartsOn]);

  const eventsQuery = useEvents(range.from, range.to);
  const eventsByDate = useMemo(() => groupByDate(eventsQuery.data ?? []), [eventsQuery.data]);

  const deadlinesQuery = useTasks({
    view: 'all',
    dueDate: selectedDate,
    limit: 100,
    today,
  });
  const dueTasks = deadlinesQuery.data?.items ?? [];
  const pendingDue = dueTasks.filter((task) => task.status === 'pending').length;
  const totalDue = deadlinesQuery.data?.pagination.total ?? 0;

  const selectDate = (key: string) => {
    setSelectedDate(key);
    setCursorDate(key);
  };

  const goToday = () => {
    setSelectedDate(today);
    setCursorDate(today);
  };

  const shift = (direction: -1 | 1) => {
    if (viewMode === 'month') {
      const nextCursor = addMonthsKey(cursorDate, direction);
      const nextSelected = addMonthsKey(selectedDate, direction);
      setCursorDate(nextCursor);
      setSelectedDate(
        isSameMonthKey(nextSelected, nextCursor)
          ? nextSelected
          : `${nextCursor.slice(0, 8)}01`,
      );
      return;
    }
    const next = addDaysKey(selectedDate, (viewMode === 'week' ? 7 : 1) * direction);
    setSelectedDate(next);
    setCursorDate(next);
  };

  const changeView = (mode: CalendarView) => {
    setViewMode(mode);
    setCursorDate(selectedDate);
  };

  const openAddEvent = (defaults?: { date?: string; startTime?: string; endTime?: string }) => {
    setEventDialog({ open: true, event: null, defaults: defaults ?? { date: selectedDate } });
  };
  const openEditEvent = (event: CalendarEvent) => {
    setEventDialog({ open: true, event, defaults: undefined });
  };

  const rangeLabel = useMemo(() => {
    if (viewMode === 'month') return formatMonthYear(cursorDate);
    if (viewMode === 'week') {
      const days = weekDays(selectedDate, weekStartsOn);
      return `${formatDay(days[0], 'd MMM')} – ${formatDay(days[6], 'd MMM yyyy')}`;
    }
    return formatFullDate(selectedDate);
  }, [viewMode, cursorDate, selectedDate, weekStartsOn]);

  const week = useMemo(() => weekDays(selectedDate, weekStartsOn), [selectedDate, weekStartsOn]);
  const selectedEvents = eventsByDate.get(selectedDate) ?? [];

  const timelineCard = (scrollable: boolean) => (
    <section className="card p-4 sm:p-5" aria-label="Day timeline">
      <CardHeader
        icon={<Clock className="h-[18px] w-[18px]" />}
        title="Timeline"
        subtitle={formatLongDate(selectedDate)}
        action={
          <button
            type="button"
            onClick={() => openAddEvent({ date: selectedDate })}
            aria-label="Add event on the selected day"
            title="Add event"
            className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface2 hover:text-ink"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        }
      />

      <div className="mt-4 space-y-3">
        <DaySummaryStrip
          events={eventsQuery.isLoading ? [] : selectedEvents}
          pendingTasks={pendingDue}
          totalTasksDue={totalDue}
        />

        {eventsQuery.isLoading ? (
          <Skeleton className="h-[480px] rounded-2xl" />
        ) : eventsQuery.isError ? (
          <div className="rounded-2xl border border-danger/25 bg-danger/10 px-4 py-5 text-center">
            <AlertTriangle className="mx-auto h-5 w-5 text-danger" aria-hidden="true" />
            <p className="mt-2 text-[13px] font-medium text-danger">
              Your events couldn&apos;t load right now.
            </p>
            <Button
              size="sm"
              variant="secondary"
              className="mt-3"
              onClick={() => void eventsQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : (
          <>
            <DayTimeline
              selectedDate={selectedDate}
              events={selectedEvents}
              timeFormat={timeFormat}
              scrollable={scrollable}
              onAddEvent={(defaults) => openAddEvent(defaults)}
              onEditEvent={openEditEvent}
            />
            <p className="text-[11px] leading-relaxed text-muted">
              Drag a block vertically to reschedule in 15-minute steps, click a block
              to edit it, or click any empty slot to add an event at that time.
            </p>
          </>
        )}
      </div>
    </section>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Calendar"
        title="Calendar & Timeline"
        subtitle="Plan by month, scan the week, and shape each day hour by hour on a visual timeline."
        actions={
          <Button onClick={() => openAddEvent({ date: selectedDate })}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add event
          </Button>
        }
      />

      <div className="card mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-3.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => shift(-1)}
            aria-label={`Previous ${viewMode}`}
            title={`Previous ${viewMode}`}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-ink"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goToday}
            disabled={selectedDate === today && (viewMode !== 'month' || cursorDate === today)}
            className="h-9 shrink-0 rounded-xl border border-line bg-surface px-3 text-[12.5px] font-semibold text-ink transition-colors hover:border-line-strong hover:bg-surface2 disabled:opacity-50"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shift(1)}
            aria-label={`Next ${viewMode}`}
            title={`Next ${viewMode}`}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-ink"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <h2 className="ml-1.5 flex min-w-0 items-center gap-2 text-[15px] font-semibold tracking-[-0.015em] text-ink sm:text-[16px]">
            <span className="truncate">{rangeLabel}</span>
            {eventsQuery.isFetching ? (
              <span
                className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-accent"
                aria-label="Loading events"
              />
            ) : null}
          </h2>
        </div>

        <SegmentedControl
          options={VIEW_OPTIONS}
          value={viewMode}
          onChange={changeView}
          ariaLabel="Calendar view"
          size="sm"
          className="self-start sm:self-auto"
        />
      </div>

      {viewMode === 'day' ? (
        <div className="mx-auto max-w-3xl">{timelineCard(false)}</div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0">
            {viewMode === 'month' ? (
              <MonthView
                cursorDate={cursorDate}
                selectedDate={selectedDate}
                today={today}
                weekStartsOn={weekStartsOn}
                timeFormat={timeFormat}
                eventsByDate={eventsByDate}
                onSelectDate={selectDate}
                onEditEvent={openEditEvent}
                onAddEventFor={(date) => openAddEvent({ date })}
              />
            ) : (
              <WeekView
                days={week}
                selectedDate={selectedDate}
                today={today}
                timeFormat={timeFormat}
                eventsByDate={eventsByDate}
                onSelectDate={selectDate}
                onEditEvent={openEditEvent}
                onAddEventFor={(date) => openAddEvent({ date })}
              />
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[11.5px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                Today
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent/25 ring-1 ring-accent/50" aria-hidden="true" />
                Selected day
              </span>
              <span>Click a day to select it. Use the + button on any day to add an event.</span>
            </div>
          </div>

          <aside className="min-w-0 xl:sticky xl:top-6 xl:self-start">{timelineCard(true)}</aside>
        </div>
      )}

      <EventDialog
        open={eventDialog.open}
        event={eventDialog.event}
        defaults={eventDialog.defaults}
        onClose={() => setEventDialog({ open: false, event: null })}
      />
    </div>
  );
}

/** Local `today` key derived from the ticking `now` timestamp. */
function toDateKeySafe(now: number): string {
  if (Math.abs(now - Date.now()) < 1000) return todayKey();
  const date = new Date(now);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
