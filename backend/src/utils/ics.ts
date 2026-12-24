import { addDays, isValidDateString } from './date';

export interface IcsEventLike {
  title: string;
  description: string;
  date: string;
  endDate?: string | null;
  startTime: string;
  endTime: string;
  allDay?: boolean;
  location: string;
  category: string;
  reminderMinutes?: number | null;
  recurrence?: string;
  recurrenceEndDate?: string | null;
}

export interface ParsedIcsEvent {
  title: string;
  description: string;
  date: string;
  endDate: string | null;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location: string;
  recurrence: string;
  recurrenceEndDate: string | null;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function unescapeIcsText(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

function compactDate(date: string): string {
  return date.replace(/-/g, '');
}

function compactDateTime(date: string, time: string): string {
  return `${compactDate(date)}T${time.replace(':', '')}00`;
}

function recurrenceRule(event: IcsEventLike): string | null {
  const recurrence = event.recurrence ?? 'none';
  let freq: string | null = null;
  if (recurrence === 'daily') freq = 'FREQ=DAILY';
  else if (recurrence === 'weekly') freq = 'FREQ=WEEKLY';
  else if (recurrence === 'weekdays') freq = 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR';
  else if (recurrence === 'monthly') freq = 'FREQ=MONTHLY';
  if (!freq) return null;
  if (event.recurrenceEndDate) {
    freq += `;UNTIL=${compactDate(event.recurrenceEndDate)}T235959`;
  }
  return `RRULE:${freq}`;
}

function foldLine(line: string): string[] {
  if (line.length <= 75) return [line];
  const parts: string[] = [];
  let rest = line;
  parts.push(rest.slice(0, 75));
  rest = rest.slice(75);
  while (rest.length > 0) {
    parts.push(` ${rest.slice(0, 74)}`);
    rest = rest.slice(74);
  }
  return parts;
}

/** Serialises events to a valid VCALENDAR document (timed events use floating local times). */
export function eventsToIcs(events: IcsEventLike[]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DAYLINE//Calendar//EN',
    'CALSCALE:GREGORIAN',
  ];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  for (const event of events) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${compactDate(event.date)}-${compactDateTime(event.date, event.startTime)}@dayline`);
    lines.push(`DTSTAMP:${stamp}`);
    if (event.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${compactDate(event.date)}`);
      const endDate = event.endDate ?? event.date;
      lines.push(`DTEND;VALUE=DATE:${compactDate(addDays(endDate, 1))}`);
    } else {
      lines.push(`DTSTART:${compactDateTime(event.date, event.startTime)}`);
      lines.push(`DTEND:${compactDateTime(event.endDate ?? event.date, event.endTime)}`);
    }
    const rrule = recurrenceRule(event);
    if (rrule) lines.push(rrule);
    lines.push(`SUMMARY:${escapeIcsText(event.title)}`);
    if (event.description) lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`);
    if (event.location) lines.push(`LOCATION:${escapeIcsText(event.location)}`);
    lines.push(`CATEGORIES:${escapeIcsText(event.category)}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.flatMap(foldLine).join('\r\n') + '\r\n';
}

function parseIcsDateTime(
  value: string,
  timezone: string,
): { date: string; time: string | null; allDay: boolean } | null {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/i.exec(value.trim());
  if (!match) return null;
  const date = `${match[1]}-${match[2]}-${match[3]}`;
  if (!isValidDateString(date)) return null;
  if (!match[4]) return { date, time: null, allDay: true };

  const hours = Number(match[4]);
  const minutes = Number(match[5]);
  const seconds = Number(match[6] ?? '0');
  if (hours > 23 || minutes > 59 || seconds > 60) return null;

  if (match[7]) {
    // UTC instant: convert to the user's local calendar date and wall time.
    const instant = new Date(Date.UTC(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      hours,
      minutes,
      seconds,
    ));
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(instant);
      const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
      const localDate = `${get('year')}-${get('month')}-${get('day')}`;
      const localTime = `${get('hour')}:${get('minute')}`;
      if (isValidDateString(localDate)) {
        return { date: localDate, time: localTime, allDay: false };
      }
    } catch {
      // Fall back to UTC below.
    }
    return {
      date: instant.toISOString().slice(0, 10),
      time: `${String(instant.getUTCHours()).padStart(2, '0')}:${String(instant.getUTCMinutes()).padStart(2, '0')}`,
      allDay: false,
    };
  }

  return {
    date,
    time: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    allDay: false,
  };
}

/**
 * Parses VEVENT blocks from an ICS document. Unsupported or malformed blocks
 * are skipped rather than aborting the import.
 */
export function parseIcsEvents(ics: string, timezone: string): ParsedIcsEvent[] {
  const unfolded = ics.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
  const lines = unfolded.split('\n');
  const events: ParsedIcsEvent[] = [];
  let current: Record<string, { value: string; params: string }> | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.toUpperCase() === 'BEGIN:VEVENT') {
      current = {};
      continue;
    }
    if (line.toUpperCase() === 'END:VEVENT') {
      if (current) {
        const event = buildIcsEvent(current, timezone);
        if (event) events.push(event);
      }
      current = null;
      continue;
    }
    if (!current) continue;
    const colonIndex = line.indexOf(':');
    if (colonIndex === -1) continue;
    const left = line.slice(0, colonIndex);
    const value = line.slice(colonIndex + 1);
    const [rawName, ...rawParams] = left.split(';');
    const name = rawName.toUpperCase();
    const params = rawParams.join(';').toUpperCase();
    current[name] = { value, params };
  }

  return events;
}

function buildIcsEvent(
  fields: Record<string, { value: string; params: string }>,
  timezone: string,
): ParsedIcsEvent | null {
  const summary = fields.SUMMARY?.value.trim();
  const dtstart = fields.DTSTART?.value;
  if (!summary || !dtstart) return null;

  const parsedStart = parseIcsDateTime(dtstart, timezone);
  if (!parsedStart) return null;

  const parsedEnd = fields.DTEND?.value
    ? parseIcsDateTime(fields.DTEND.value, timezone)
    : null;

  const date = parsedStart.date;
  let endDate: string | null = null;
  let allDay = parsedStart.allDay;
  let startTime = parsedStart.time ?? '00:00';
  let endTime = parsedEnd?.time ?? '23:59';

  if (parsedEnd) {
    // All-day DTEND is exclusive.
    if (parsedEnd.allDay) {
      allDay = true;
      const exclusiveEnd = parsedEnd.date;
      if (exclusiveEnd > date) {
        const inclusive = addDays(exclusiveEnd, -1);
        endDate = inclusive > date ? inclusive : null;
      }
      startTime = '00:00';
      endTime = '23:59';
    } else if (parsedEnd.date > date) {
      endDate = parsedEnd.date;
      endTime = '23:59';
    } else if (parsedEnd.time && parsedEnd.time <= startTime) {
      endTime = '23:59';
    }
  } else if (allDay) {
    startTime = '00:00';
    endTime = '23:59';
  } else {
    // Default a missing DTEND to one hour.
    const [hours, minutes] = startTime.split(':').map(Number);
    const endMinutes = Math.min(23 * 60 + 59, hours * 60 + minutes + 60);
    endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;
  }

  let recurrence = 'none';
  let recurrenceEndDate: string | null = null;
  if (fields.RRULE?.value) {
    const parts = fields.RRULE.value.toUpperCase().split(';');
    const get = (key: string) => parts.find((part) => part.startsWith(`${key}=`))?.split('=')[1];
    const freq = get('FREQ');
    const byDay = get('BYDAY') ?? '';
    if (freq === 'DAILY') recurrence = 'daily';
    else if (freq === 'WEEKLY') {
      const days = byDay.split(',').filter(Boolean);
      const weekdaysOnly =
        days.length > 0 &&
        days.every((day) => ['MO', 'TU', 'WE', 'TH', 'FR'].includes(day)) &&
        days.length >= 2;
      recurrence = weekdaysOnly ? 'weekdays' : 'weekly';
    } else if (freq === 'MONTHLY') recurrence = 'monthly';

    const until = get('UNTIL');
    if (until && /^\d{8}/.test(until)) {
      recurrenceEndDate = `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}`;
      if (!isValidDateString(recurrenceEndDate)) recurrenceEndDate = null;
    }
  }

  return {
    title: unescapeIcsText(summary).slice(0, 200),
    description: unescapeIcsText(fields.DESCRIPTION?.value ?? '').slice(0, 4000),
    date,
    endDate,
    startTime,
    endTime,
    allDay,
    location: unescapeIcsText(fields.LOCATION?.value ?? '').slice(0, 200),
    recurrence,
    recurrenceEndDate: recurrence === 'none' ? null : recurrenceEndDate,
  };
}
