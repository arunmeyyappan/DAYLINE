import type { Types } from 'mongoose';
import { CalendarEvent, type ICalendarEvent } from '../models';
import type { Recurrence } from '../constants';
import { AppError } from '../utils/AppError';
import {
  addDays,
  addMonths,
  diffInDays,
  nextWeekday,
} from '../utils/date';
import { eventsToIcs, parseIcsEvents } from '../utils/ics';
import {
  createEventSchema,
  type CreateEventInput,
  type UpdateEventInput,
} from '../validators/eventValidators';
import { getSettings } from './settingsService';
import { recomputeDay } from './statsService';

const MAX_RANGE_DAYS = 366;
const MAX_IMPORT_EVENTS = 1000;

interface EventShape {
  date: string;
  endDate?: string | null;
  startTime: string;
  endTime: string;
  allDay?: boolean;
  recurrence?: Recurrence | null;
  recurrenceEndDate?: string | null;
}

function normaliseTimes(shape: EventShape) {
  if (shape.allDay) {
    return { startTime: '00:00', endTime: '23:59' };
  }
  if (shape.endTime <= shape.startTime) {
    throw AppError.unprocessable('The end time must be after the start time.', [
      { path: 'endTime', message: 'The end time must be after the start time.' },
    ]);
  }
  return { startTime: shape.startTime, endTime: shape.endTime };
}

function assertValidRange(shape: EventShape): void {
  if (shape.endDate && shape.endDate < shape.date) {
    throw AppError.unprocessable('The end date must be on or after the start date.', [
      { path: 'endDate', message: 'The end date must be on or after the start date.' },
    ]);
  }
  if (shape.recurrenceEndDate && shape.recurrenceEndDate < shape.date) {
    throw AppError.unprocessable('The repeat end date must be on or after the start date.', [
      {
        path: 'recurrenceEndDate',
        message: 'The repeat end date must be on or after the start date.',
      },
    ]);
  }
}

function nextOccurrence(date: string, recurrence: Recurrence): string | null {
  switch (recurrence) {
    case 'daily':
      return addDays(date, 1);
    case 'weekdays':
      return nextWeekday(date);
    case 'weekly':
      return addDays(date, 7);
    case 'monthly':
      return addMonths(date, 1);
    default:
      return null;
  }
}

/** Expands a recurring event into occurrences that intersect [from, to]. */
function expandRecurrence(
  event: ICalendarEvent,
  from: string,
  to: string,
): Array<Record<string, unknown>> {
  const recurrence = event.recurrence as Recurrence;
  const base = event.toJSON() as unknown as Record<string, unknown>;
  const seriesEnd = event.recurrenceEndDate ?? null;
  const lastDate = seriesEnd && seriesEnd < to ? seriesEnd : to;
  if (lastDate < from && !(event.date <= to && (event.endDate ?? event.date) >= from)) {
    return [];
  }

  let cursor = event.date;
  if (recurrence !== 'none' && cursor < from) {
    const gap = diffInDays(cursor, from);
    if (gap > 0) {
      if (recurrence === 'daily') {
        cursor = addDays(cursor, Math.max(0, gap - 1));
      } else if (recurrence === 'weekly') {
        cursor = addDays(cursor, Math.floor(gap / 7) * 7);
      } else if (recurrence === 'weekdays') {
        cursor = addDays(cursor, Math.floor(gap / 7) * 7);
      } else if (recurrence === 'monthly') {
        cursor = addMonths(event.date, Math.max(0, Math.floor(gap / 28) - 1));
      }
    }
  }

  const occurrences: Array<Record<string, unknown>> = [];
  let guard = 0;
  // If the series started in the future relative to from we still begin at its start.
  while (cursor && cursor <= lastDate && guard < 800) {
    guard += 1;
    if (cursor >= event.date) {
      const offset = diffInDays(event.date, cursor);
      const occurrenceEnd = event.endDate ? addDays(event.endDate, offset) : null;
      const occurrenceLast = occurrenceEnd ?? cursor;
      if (!occurrenceEnd && event.endDate === null) {
        // Single-day occurrence.
        if (cursor >= from) {
          occurrences.push({
            ...base,
            date: cursor,
            endDate: null,
            seriesDate: event.date,
            seriesEndDate: null,
            isRecurringOccurrence: true,
          });
        }
      } else if (cursor <= to && occurrenceLast >= from) {
        occurrences.push({
          ...base,
          date: cursor,
          endDate: occurrenceEnd,
          seriesDate: event.date,
          seriesEndDate: event.endDate,
          isRecurringOccurrence: true,
        });
      }
    }
    const next = nextOccurrence(cursor, recurrence);
    if (!next) break;
    cursor = next;
  }
  return occurrences;
}

export async function listEvents(
  userId: string,
  from: string,
  to: string,
) {
  if (diffInDays(from, to) > MAX_RANGE_DAYS) {
    throw AppError.badRequest('Please request a range of one year or less.');
  }

  const [nonRecurring, recurring] = await Promise.all([
    CalendarEvent.find({
      userId,
      $and: [
        { $or: [{ recurrence: 'none' }, { recurrence: { $exists: false } }] },
        { date: { $lte: to } },
        {
          $or: [
            { endDate: { $ne: null, $gte: from } },
            { endDate: null, date: { $gte: from } },
            { endDate: { $exists: false }, date: { $gte: from } },
          ],
        },
      ],
    }),
    CalendarEvent.find({
      userId,
      recurrence: { $nin: ['none', null] },
      date: { $lte: to },
      $or: [
        { recurrenceEndDate: null },
        { recurrenceEndDate: { $exists: false } },
        { recurrenceEndDate: { $gte: from } },
      ],
    }),
  ]);

  const result: Array<Record<string, unknown>> = [];
  for (const event of nonRecurring) {
    result.push(event.toJSON() as unknown as Record<string, unknown>);
  }
  for (const event of recurring) {
    result.push(...expandRecurrence(event, from, to));
  }

  result.sort((a, b) => {
    const dateCompare = String(a.date).localeCompare(String(b.date));
    if (dateCompare !== 0) return dateCompare;
    const startCompare = String(a.startTime).localeCompare(String(b.startTime));
    if (startCompare !== 0) return startCompare;
    return String(a.title).localeCompare(String(b.title));
  });
  return result;
}

export async function getEvent(userId: string, eventId: string) {
  const event = await CalendarEvent.findOne({ _id: eventId, userId });
  if (!event) throw AppError.notFound('That event could not be found.');
  return event.toJSON();
}

export async function createEvent(
  userId: string,
  input: CreateEventInput,
  timezone: string,
) {
  const allDay = input.allDay ?? false;
  const shape: EventShape = {
    date: input.date,
    endDate: input.endDate ?? null,
    startTime: input.startTime ?? (allDay ? '00:00' : ''),
    endTime: input.endTime ?? (allDay ? '23:59' : ''),
    allDay,
    recurrence: input.recurrence ?? 'none',
    recurrenceEndDate: input.recurrenceEndDate ?? null,
  };
  const { startTime, endTime } = normaliseTimes(shape);
  assertValidRange(shape);
  const endDate =
    shape.endDate && shape.endDate > shape.date ? shape.endDate : null;
  const recurrence = shape.recurrence ?? 'none';

  const event = await CalendarEvent.create({
    userId,
    title: input.title,
    description: input.description ?? '',
    date: input.date,
    endDate,
    startTime,
    endTime,
    allDay,
    location: input.location ?? '',
    category: input.category ?? 'personal',
    reminderMinutes: input.reminderMinutes ?? null,
    recurrence,
    recurrenceEndDate: recurrence === 'none' ? null : shape.recurrenceEndDate ?? null,
  });

  const settings = await getSettings(userId);
  const dates = new Set([event.date]);
  if (event.endDate) dates.add(event.endDate);
  await Promise.all(
    Array.from(dates).map((date) =>
      recomputeDay(userId, date, timezone, settings.dailyFocusGoalMinutes),
    ),
  );

  return event;
}

export async function updateEvent(
  userId: string,
  eventId: string,
  input: UpdateEventInput,
  timezone: string,
) {
  const event = await CalendarEvent.findOne({ _id: eventId, userId });
  if (!event) throw AppError.notFound('That event could not be found.');

  const previousDates = new Set(
    [event.date, event.endDate].filter((value): value is string => Boolean(value)),
  );

  if (input.title !== undefined) event.title = input.title;
  if (input.description !== undefined) event.description = input.description;
  if (input.date !== undefined) event.date = input.date;
  if (input.endDate !== undefined) event.endDate = input.endDate;
  if (input.startTime !== undefined) event.startTime = input.startTime;
  if (input.endTime !== undefined) event.endTime = input.endTime;
  if (input.allDay !== undefined) event.allDay = input.allDay;
  if (input.location !== undefined) event.location = input.location;
  if (input.category !== undefined) event.category = input.category;
  if (input.reminderMinutes !== undefined) {
    event.reminderMinutes = input.reminderMinutes;
  }
  if (input.recurrence !== undefined) {
    event.recurrence = input.recurrence;
    if (input.recurrence === 'none') event.recurrenceEndDate = null;
  }
  if (input.recurrenceEndDate !== undefined) {
    event.recurrenceEndDate =
      event.recurrence === 'none' ? null : input.recurrenceEndDate;
  }
  if (event.allDay) {
    event.startTime = '00:00';
    event.endTime = '23:59';
  }

  const shape: EventShape = {
    date: event.date,
    endDate: event.endDate,
    startTime: event.startTime,
    endTime: event.endTime,
    allDay: event.allDay,
    recurrence: event.recurrence,
    recurrenceEndDate: event.recurrenceEndDate,
  };
  const times = normaliseTimes(shape);
  event.startTime = times.startTime;
  event.endTime = times.endTime;
  assertValidRange(shape);
  if (event.endDate && event.endDate <= event.date) {
    event.endDate = null;
  }
  await event.save();

  const settings = await getSettings(userId);
  const dates = new Set(previousDates);
  dates.add(event.date);
  if (event.endDate) dates.add(event.endDate);
  await Promise.all(
    Array.from(dates).map((date) =>
      recomputeDay(userId, date, timezone, settings.dailyFocusGoalMinutes),
    ),
  );

  return event;
}

export async function deleteEvent(
  userId: string,
  eventId: string,
  timezone: string,
) {
  const event = await CalendarEvent.findOneAndDelete({ _id: eventId, userId });
  if (!event) throw AppError.notFound('That event could not be found.');

  const settings = await getSettings(userId);
  const dates = new Set([event.date]);
  if (event.endDate) dates.add(event.endDate);
  await Promise.all(
    Array.from(dates).map((date) =>
      recomputeDay(userId, date, timezone, settings.dailyFocusGoalMinutes),
    ),
  );

  return event;
}

export async function exportEventsIcs(userId: string): Promise<string> {
  const events = await CalendarEvent.find({ userId }).sort({
    date: 1,
    startTime: 1,
  });
  return eventsToIcs(
    events.map((event) => ({
      title: event.title,
      description: event.description,
      date: event.date,
      endDate: event.endDate,
      startTime: event.startTime,
      endTime: event.endTime,
      allDay: event.allDay,
      location: event.location,
      category: event.category,
      reminderMinutes: event.reminderMinutes,
      recurrence: event.recurrence,
      recurrenceEndDate: event.recurrenceEndDate,
    })),
  );
}

export async function importEventsIcs(
  userId: string,
  ics: string,
  timezone: string,
) {
  const parsed = parseIcsEvents(ics, timezone).slice(0, MAX_IMPORT_EVENTS);
  if (parsed.length === 0) {
    throw AppError.badRequest('No events were found in that ICS file.');
  }

  const existing = await CalendarEvent.find({ userId }).select(
    'title date startTime',
  );
  const seen = new Set(
    existing.map(
      (event) => `${event.date}|${event.startTime}|${event.title.toLowerCase()}`,
    ),
  );

  let imported = 0;
  let skipped = 0;
  for (const candidate of parsed) {
    const validated = createEventSchema.safeParse(candidate);
    if (!validated.success) {
      skipped += 1;
      continue;
    }
    const key = `${validated.data.date}|${
      validated.data.allDay ? '00:00' : validated.data.startTime ?? '00:00'
    }|${validated.data.title.toLowerCase()}`;
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    try {
      await createEvent(userId, validated.data, timezone);
      seen.add(key);
      imported += 1;
    } catch {
      skipped += 1;
    }
  }

  return { imported, skipped, total: parsed.length };
}

export type EventId = Types.ObjectId | string;
export type EventDocument = ICalendarEvent;
