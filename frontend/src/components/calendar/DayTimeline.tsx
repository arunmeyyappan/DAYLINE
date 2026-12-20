import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type MouseEvent as ReactMouseEvent } from 'react';
import toast from 'react-hot-toast';
import { CalendarDays, Clock, ListTodo } from 'lucide-react';
import type { CalendarEvent, TimeFormat } from '../../types';
import { CATEGORY_META, formatMinutes, formatTimeRange, formatTimeValue } from '../../lib/constants';
import {
  minutesToTimeValue,
  timeToMinutesValue,
  todayKey,
} from '../../lib/dates';
import { clamp, cn } from '../../lib/utils';
import { getErrorMessage } from '../../lib/api';
import { useUpdateEvent } from '../../hooks/queries';
import {
  HOUR_HEIGHT,
  SNAP_MINUTES,
  layoutDayEvents,
  type LaidOutEvent,
} from '../../lib/timeline';

const DAY_MINUTES = 24 * 60;

function hourLabel(hour: number, timeFormat: TimeFormat): string {
  const value = `${String(hour).padStart(2, '0')}:00`;
  return timeFormat === '12h' ? formatTimeValue(value, '12h') : value;
}

interface TimelineBlockProps {
  laid: LaidOutEvent;
  selectedDate: string;
  isToday: boolean;
  nowMinutes: number;
  timeFormat: TimeFormat;
  pending: boolean;
  onEdit: (event: CalendarEvent) => void;
  onReschedule: (event: CalendarEvent, newStartMinutes: number, durationMinutes: number) => void;
}

function TimelineBlock({
  laid,
  selectedDate,
  isToday,
  nowMinutes,
  timeFormat,
  pending,
  onEdit,
  onReschedule,
}: TimelineBlockProps) {
  const { event, lane, lanes } = laid;
  const meta = CATEGORY_META[event.category];
  const startMin = timeToMinutesValue(event.startTime);
  const endMin = Math.max(startMin + 15, timeToMinutesValue(event.endTime));
  const duration = endMin - startMin;
  const maxStart = DAY_MINUTES - duration;

  const [drag, setDrag] = useState<{
    pointerId: number;
    startY: number;
    delta: number;
    moved: boolean;
  } | null>(null);

  const effectiveStart = drag ? clamp(startMin + drag.delta, 0, maxStart) : startMin;
  const top = (effectiveStart / 60) * HOUR_HEIGHT;
  const height = Math.max(26, (duration / 60) * HOUR_HEIGHT - 2);
  const past = selectedDate < todayKey() || (isToday && endMin <= nowMinutes);
  const current = isToday && startMin <= nowMinutes && nowMinutes < endMin;

  const handlePointerDown = (pointerEvent: ReactPointerEvent<HTMLButtonElement>) => {
    if (pending) return;
    if (pointerEvent.pointerType === 'mouse' && pointerEvent.button !== 0) return;
    try {
      pointerEvent.currentTarget.setPointerCapture(pointerEvent.pointerId);
    } catch {
      // Pointer capture is a progressive enhancement.
    }
    setDrag({
      pointerId: pointerEvent.pointerId,
      startY: pointerEvent.clientY,
      delta: 0,
      moved: false,
    });
  };

  const handlePointerMove = (pointerEvent: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag || pointerEvent.pointerId !== drag.pointerId) return;
    const rawDeltaMinutes = ((pointerEvent.clientY - drag.startY) / HOUR_HEIGHT) * 60;
    const snapped = Math.round(rawDeltaMinutes / SNAP_MINUTES) * SNAP_MINUTES;
    const nextStart = clamp(startMin + snapped, 0, maxStart);
    setDrag((previous) =>
      previous
        ? {
            ...previous,
            delta: nextStart - startMin,
            moved: previous.moved || Math.abs(pointerEvent.clientY - previous.startY) > 4,
          }
        : previous,
    );
  };

  const finishDrag = (pointerEvent: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag || pointerEvent.pointerId !== drag.pointerId) return;
    const finished = drag;
    setDrag(null);
    if (!finished.moved) {
      onEdit(event);
      return;
    }
    const nextStart = clamp(startMin + finished.delta, 0, maxStart);
    if (nextStart !== startMin) onReschedule(event, nextStart, duration);
  };

  const cancelDrag = (pointerEvent: ReactPointerEvent<HTMLButtonElement>) => {
    if (drag && pointerEvent.pointerId === drag.pointerId) setDrag(null);
  };

  return (
    <button
      type="button"
      aria-label={`${event.title}, ${formatTimeRange(event.startTime, event.endTime, timeFormat)}. Drag vertically to reschedule, or press Enter to edit.`}
      title="Drag vertically to reschedule · click to edit"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={cancelDrag}
      onClick={(clickEvent) => {
        clickEvent.stopPropagation();
        // Keyboard activation (Enter/Space) fires click with detail 0.
        if (clickEvent.detail === 0) onEdit(event);
      }}
      style={{
        top,
        height,
        left: `calc(${(lane / lanes) * 100}% + 3px)`,
        width: `calc(${100 / lanes}% - 6px)`,
        backgroundColor: drag ? `${meta.color}38` : `${meta.color}1c`,
        borderColor: `${meta.color}55`,
        borderLeft: `3px solid ${meta.color}`,
        touchAction: 'none',
        transition: drag ? 'none' : 'top 180ms ease, box-shadow 180ms ease',
      }}
      className={cn(
        'group absolute z-[5] overflow-hidden rounded-[10px] border px-2 py-1 text-left shadow-soft outline-none select-none',
        'focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface',
        drag ? 'z-20 cursor-grabbing shadow-lift' : 'cursor-grab hover:shadow-lift',
        past && !drag && 'opacity-55',
        current && 'ring-2 ring-accent/45',
        pending && 'pointer-events-none opacity-60',
      )}
    >
      <span className="flex items-center gap-1.5">
        <span className="min-w-0 flex-1 truncate text-[12px] font-semibold leading-tight text-ink">
          {event.title}
        </span>
        {drag && drag.moved ? (
          <span className="tnum shrink-0 rounded-md bg-accent px-1 py-0.5 text-[9.5px] font-bold leading-none text-white dark:text-[#0d0b1a]">
            {formatTimeValue(minutesToTimeValue(effectiveStart), timeFormat)}
          </span>
        ) : null}
      </span>
      {height >= 46 ? (
        <span className="mt-0.5 block truncate text-[10.5px] leading-tight text-muted">
          {formatTimeRange(event.startTime, event.endTime, timeFormat)}
          {event.location ? ` · ${event.location}` : ''}
        </span>
      ) : null}
    </button>
  );
}

interface DayTimelineProps {
  selectedDate: string;
  events: CalendarEvent[];
  timeFormat: TimeFormat;
  scrollable?: boolean;
  onAddEvent: (defaults: { date: string; startTime: string; endTime: string }) => void;
  onEditEvent: (event: CalendarEvent) => void;
}

export function DayTimeline({
  selectedDate,
  events,
  timeFormat,
  scrollable = false,
  onAddEvent,
  onEditEvent,
}: DayTimelineProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const updateEvent = useUpdateEvent();
  const today = todayKey();
  const isToday = selectedDate === today;
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  useEffect(() => {
    if (!scrollable) return;
    const element = scrollRef.current;
    if (!element) return;
    const earliest =
      events.length > 0
        ? Math.min(...events.map((event) => timeToMinutesValue(event.startTime)))
        : null;
    const targetHour = isToday
      ? new Date().getHours()
      : earliest !== null
        ? Math.floor(earliest / 60)
        : 8;
    element.scrollTop = Math.max(0, (Math.min(targetHour, 22) - 1.25) * HOUR_HEIGHT);
    // Only re-position when the panel or the selected day changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollable, selectedDate]);

  const laidOut = layoutDayEvents(events);

  const handleLayerClick = (clickEvent: ReactMouseEvent<HTMLDivElement>) => {
    if (clickEvent.target !== clickEvent.currentTarget) return;
    const rect = clickEvent.currentTarget.getBoundingClientRect();
    const offsetY = clickEvent.clientY - rect.top;
    const rawMinutes = (offsetY / HOUR_HEIGHT) * 60;
    const startMinutes = clamp(
      Math.floor(rawMinutes / SNAP_MINUTES) * SNAP_MINUTES,
      0,
      DAY_MINUTES - SNAP_MINUTES,
    );
    onAddEvent({
      date: selectedDate,
      startTime: minutesToTimeValue(startMinutes),
      endTime: minutesToTimeValue(Math.min(DAY_MINUTES - 1, startMinutes + 60)),
    });
  };

  return (
    <div
      ref={scrollRef}
      className={cn(
        'relative rounded-2xl border border-line bg-surface',
        scrollable && 'max-h-[620px] overflow-y-auto',
      )}
    >
      <div className="relative flex" style={{ height: (DAY_MINUTES / 60) * HOUR_HEIGHT }}>
        {/* Hour gutter */}
        <div className="relative w-14 shrink-0 sm:w-16" aria-hidden="true">
          {Array.from({ length: 24 }, (_, hour) => (
            <span
              key={hour}
              className={cn(
                'tnum absolute right-2 text-[10.5px] font-medium text-muted',
                hour > 0 && '-translate-y-1/2',
              )}
              style={{ top: hour * HOUR_HEIGHT + (hour === 0 ? 5 : 0) }}
            >
              {hourLabel(hour, timeFormat)}
            </span>
          ))}
        </div>

        {/* Events layer — click empty space to add */}
        <div
          className="relative min-w-0 flex-1 cursor-copy"
          onClick={handleLayerClick}
          title="Click an empty slot to add an event"
        >
          {Array.from({ length: 24 }, (_, hour) => (
            <div key={hour}>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 border-t border-line"
                style={{ top: hour * HOUR_HEIGHT }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line/60"
                style={{ top: hour * HOUR_HEIGHT + HOUR_HEIGHT / 2 }}
              />
            </div>
          ))}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-line"
          />

          {isToday ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
              style={{ top: (nowMinutes / 60) * HOUR_HEIGHT }}
            >
              <span className="absolute -left-[5px] h-2.5 w-2.5 rounded-full bg-danger shadow-[0_0_0_3px_rgb(var(--danger)/0.2)]" />
              <span className="h-px w-full bg-danger/80" />
            </div>
          ) : null}

          {events.length === 0 ? (
            <div
              className="pointer-events-none absolute inset-x-4 z-[1] rounded-2xl border border-dashed border-line bg-surface/80 px-4 py-4 text-center backdrop-blur-sm"
              style={{ top: 9.5 * HOUR_HEIGHT }}
            >
              <p className="text-[13px] font-semibold text-ink">Nothing scheduled yet</p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                Click any empty slot to add an event at that time — blocks snap to
                15 minutes.
              </p>
            </div>
          ) : null}

          {laidOut.map((laid) => (
            <TimelineBlock
              key={laid.event.id}
              laid={laid}
              selectedDate={selectedDate}
              isToday={isToday}
              nowMinutes={nowMinutes}
              timeFormat={timeFormat}
              pending={false}
              onEdit={onEditEvent}
              onReschedule={(event, newStartMinutes, durationMinutes) => {
                const startTime = minutesToTimeValue(newStartMinutes);
                const rawEnd = newStartMinutes + durationMinutes;
                const endTime =
                  rawEnd >= DAY_MINUTES - 1 ? '23:59' : minutesToTimeValue(rawEnd);
                if (startTime === event.startTime && endTime === event.endTime) return;
                void (async () => {
                  try {
                    await updateEvent.mutateAsync({
                      id: event.id,
                      date: selectedDate,
                      startTime,
                      endTime,
                    });
                    toast.success(
                      `"${event.title}" moved to ${formatTimeValue(startTime, timeFormat)}.`,
                    );
                  } catch (error) {
                    toast.error(getErrorMessage(error));
                  }
                })();
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Daily summary strip shown above the timeline                               */
/* -------------------------------------------------------------------------- */

export function DaySummaryStrip({
  events,
  pendingTasks,
  totalTasksDue,
}: {
  events: CalendarEvent[];
  pendingTasks: number;
  totalTasksDue: number;
}) {
  const scheduledMinutes = events.reduce(
    (total, event) =>
      total +
      Math.max(0, timeToMinutesValue(event.endTime) - timeToMinutesValue(event.startTime)),
    0,
  );
  const chips = [
    {
      icon: CalendarDays,
      label: 'Events',
      value: String(events.length),
      tone: 'bg-accent/10 text-accent',
    },
    {
      icon: Clock,
      label: 'Scheduled',
      value: formatMinutes(scheduledMinutes),
      tone: 'bg-success/10 text-success',
    },
    {
      icon: ListTodo,
      label: 'Task deadlines',
      value: totalTasksDue > 0 ? `${pendingTasks} of ${totalTasksDue} open` : 'None',
      tone: 'bg-warning/10 text-warning',
    },
  ];

  return (
    <dl className="grid grid-cols-3 gap-2">
      {chips.map((chip) => (
        <div
          key={chip.label}
          className="rounded-xl border border-line bg-surface2/40 px-2.5 py-2.5 sm:px-3"
        >
          <dt className="flex items-center gap-1.5 text-[10.5px] font-medium text-muted">
            <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-md', chip.tone)}>
              <chip.icon className="h-3 w-3" aria-hidden="true" />
            </span>
            <span className="truncate">{chip.label}</span>
          </dt>
          <dd className="tnum mt-1 truncate text-[14px] font-semibold text-ink">{chip.value}</dd>
        </div>
      ))}
    </dl>
  );
}
