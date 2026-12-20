import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import type { TimeFormat } from '../types';
import { formatTimeValue } from './constants';

/** Local calendar date as YYYY-MM-DD (never UTC-shifted). */
export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function addDaysKey(key: string, amount: number): string {
  return toDateKey(addDays(parseDateKey(key), amount));
}

export function addMonthsKey(key: string, amount: number): string {
  return toDateKey(addMonths(parseDateKey(key), amount));
}

export function diffDays(fromKey: string, toKey: string): number {
  return differenceInCalendarDays(parseDateKey(toKey), parseDateKey(fromKey));
}

/** Week start for a date key, honouring Monday (1) or Sunday (0) starts. */
export function startOfWeekKey(key: string, weekStartsOn: 0 | 1 = 1): string {
  return toDateKey(
    startOfWeek(parseDateKey(key), { weekStartsOn }),
  );
}

export function endOfWeekKey(key: string, weekStartsOn: 0 | 1 = 1): string {
  return addDaysKey(startOfWeekKey(key, weekStartsOn), 6);
}

export function startOfMonthKey(key: string): string {
  return toDateKey(startOfMonth(parseDateKey(key)));
}

export function endOfMonthKey(key: string): string {
  const date = parseDateKey(key);
  return toDateKey(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

export function shiftMonthKey(key: string, amount: number): string {
  const date = subMonths(parseDateKey(key), -amount);
  return toDateKey(date);
}

export function isSameMonthKey(a: string, b: string): boolean {
  return isSameMonth(parseDateKey(a), parseDateKey(b));
}

export interface MonthCell {
  key: string;
  day: number;
  inMonth: boolean;
}

/** Six-week grid (42 cells) for the month containing `key`. */
export function monthGrid(key: string, weekStartsOn: 0 | 1 = 1): MonthCell[] {
  const anchor = parseDateKey(key);
  const monthStart = startOfMonth(anchor);
  const gridStart = startOfWeek(monthStart, { weekStartsOn });
  const cells: MonthCell[] = [];
  for (let index = 0; index < 42; index += 1) {
    const date = addDays(gridStart, index);
    cells.push({
      key: toDateKey(date),
      day: date.getDate(),
      inMonth: date.getMonth() === anchor.getMonth(),
    });
  }
  return cells;
}

export function weekDays(key: string, weekStartsOn: 0 | 1 = 1): string[] {
  const start = startOfWeekKey(key, weekStartsOn);
  return Array.from({ length: 7 }, (_, index) => addDaysKey(start, index));
}

export function weekdayLabels(weekStartsOn: 0 | 1 = 1): string[] {
  const mondayFirst = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return weekStartsOn === 1 ? mondayFirst : [...mondayFirst.slice(6), ...mondayFirst.slice(0, 6)];
}

export function formatDay(key: string, pattern: string): string {
  return format(parseDateKey(key), pattern);
}

export function formatLongDate(key: string): string {
  return format(parseDateKey(key), 'EEEE, d MMMM');
}

export function formatFullDate(key: string): string {
  return format(parseDateKey(key), 'EEEE, d MMMM yyyy');
}

export function formatShortDate(key: string): string {
  return format(parseDateKey(key), 'd MMM');
}

export function formatMonthYear(key: string): string {
  return format(parseDateKey(key), 'MMMM yyyy');
}

export function formatISOKey(iso: string, pattern: string): string {
  return format(parseISO(iso), pattern);
}

/** Friendly relative label for a due date/time, e.g. "Today · 14:30". */
export function describeDue(
  dueDate: string | null,
  dueTime: string | null,
  today: string,
  timeFormat: TimeFormat = '24h',
): string {
  if (!dueDate) return 'No due date';
  const diff = diffDays(today, dueDate);
  let dayLabel: string;
  if (diff === 0) dayLabel = 'Today';
  else if (diff === 1) dayLabel = 'Tomorrow';
  else if (diff === -1) dayLabel = 'Yesterday';
  else if (diff > 1 && diff < 7) dayLabel = format(parseDateKey(dueDate), 'EEEE');
  else {
    dayLabel = format(
      parseDateKey(dueDate),
      parseDateKey(dueDate).getFullYear() === parseDateKey(today).getFullYear()
        ? 'd MMM'
        : 'd MMM yyyy',
    );
  }
  return dueTime ? `${dayLabel} · ${formatTimeValue(dueTime, timeFormat)}` : dayLabel;
}

export function combineDateTime(dateKey: string, time: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1, hours ?? 0, minutes ?? 0, 0, 0);
}

export function minutesSinceMidnight(date: Date): number {
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
}

export function timeToMinutesValue(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

export function minutesToTimeValue(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(minutes)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (seconds < 60) return 'Just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return format(parseISO(iso), 'd MMM');
}

/** "Starts in 1h 20m" / "Ends in 25m" for the next event widget. */
export function describeRemaining(target: Date, now: Date): string {
  const seconds = Math.round((target.getTime() - now.getTime()) / 1000);
  if (seconds <= 0) return 'Now';
  if (seconds < 60) return 'Less than a minute';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

/** Local datetime string for an <input type="datetime-local"> value. */
export function toDateTimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

export function fromDateTimeLocalValue(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}
