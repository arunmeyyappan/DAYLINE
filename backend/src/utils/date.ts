/** Date helpers that treat calendar dates as timezone-free YYYY-MM-DD strings. */

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidDateString(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Converts an absolute timestamp into a YYYY-MM-DD date in the given timezone. */
export function localDateString(date: Date, timeZone = 'UTC'): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function addDays(dateString: string, amount: number): string {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function addMonths(dateString: string, amount: number): string {
  const [year, month, day] = dateString.split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1 + amount, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}

export function diffInDays(from: string, to: string): number {
  const start = new Date(`${from}T00:00:00.000Z`).getTime();
  const end = new Date(`${to}T00:00:00.000Z`).getTime();
  return Math.round((end - start) / 86_400_000);
}

export function startOfWeek(dateString: string, weekStartsOn = 1): string {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  const day = date.getUTCDay();
  const delta = (day - weekStartsOn + 7) % 7;
  return addDays(dateString, -delta);
}

export function endOfWeek(dateString: string, weekStartsOn = 1): string {
  return addDays(startOfWeek(dateString, weekStartsOn), 6);
}

export function eachDay(from: string, to: string, maxDays = 400): string[] {
  const days: string[] = [];
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < maxDays) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return days;
}

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(minutes)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function nextWeekday(dateString: string): string {
  let next = addDays(dateString, 1);
  while ([0, 6].includes(new Date(`${next}T00:00:00.000Z`).getUTCDay())) {
    next = addDays(next, 1);
  }
  return next;
}

export function nextRecurrenceDate(
  dateString: string,
  recurrence: 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly',
): string | null {
  switch (recurrence) {
    case 'daily':
      return addDays(dateString, 1);
    case 'weekdays':
      return nextWeekday(dateString);
    case 'weekly':
      return addDays(dateString, 7);
    case 'monthly':
      return addMonths(dateString, 1);
    default:
      return null;
  }
}

/** Consecutive run of days ending today (or yesterday when today is empty). */
export function calculateStreak(
  dates: string[],
  today: string,
): { current: number; best: number } {
  const unique = Array.from(new Set(dates)).sort();
  if (unique.length === 0) return { current: 0, best: 0 };

  let best = 1;
  let run = 1;
  for (let index = 1; index < unique.length; index += 1) {
    if (diffInDays(unique[index - 1], unique[index]) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    best = Math.max(best, run);
  }

  const set = new Set(unique);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  return { current, best };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 100);
}
