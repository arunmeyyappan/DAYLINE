import type { Types } from 'mongoose';
import { CalendarEvent, type ICalendarEvent } from '../models';
import { AppError } from '../utils/AppError';
import { diffInDays } from '../utils/date';
import type {
  CreateEventInput,
  UpdateEventInput,
} from '../validators/eventValidators';
import { getSettings } from './settingsService';
import { recomputeDay } from './statsService';

const MAX_RANGE_DAYS = 366;

export async function listEvents(
  userId: string,
  from: string,
  to: string,
) {
  if (diffInDays(from, to) > MAX_RANGE_DAYS) {
    throw AppError.badRequest('Please request a range of one year or less.');
  }

  return CalendarEvent.find({
    userId,
    date: { $gte: from, $lte: to },
  }).sort({ date: 1, startTime: 1 });
}

function assertValidTimes(startTime: string, endTime: string): void {
  if (endTime <= startTime) {
    throw AppError.unprocessable('The end time must be after the start time.', [
      { path: 'endTime', message: 'The end time must be after the start time.' },
    ]);
  }
}

export async function createEvent(
  userId: string,
  input: CreateEventInput,
  timezone: string,
) {
  assertValidTimes(input.startTime, input.endTime);

  const event = await CalendarEvent.create({
    userId,
    title: input.title,
    description: input.description ?? '',
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime,
    location: input.location ?? '',
    category: input.category ?? 'personal',
    reminderMinutes: input.reminderMinutes ?? null,
  });

  const settings = await getSettings(userId);
  await recomputeDay(userId, event.date, timezone, settings.dailyFocusGoalMinutes);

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

  const previousDate = event.date;

  if (input.title !== undefined) event.title = input.title;
  if (input.description !== undefined) event.description = input.description;
  if (input.date !== undefined) event.date = input.date;
  if (input.startTime !== undefined) event.startTime = input.startTime;
  if (input.endTime !== undefined) event.endTime = input.endTime;
  if (input.location !== undefined) event.location = input.location;
  if (input.category !== undefined) event.category = input.category;
  if (input.reminderMinutes !== undefined) {
    event.reminderMinutes = input.reminderMinutes;
  }

  assertValidTimes(event.startTime, event.endTime);
  await event.save();

  const settings = await getSettings(userId);
  const dates = new Set([previousDate, event.date]);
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
  await recomputeDay(userId, event.date, timezone, settings.dailyFocusGoalMinutes);

  return event;
}

export type EventId = Types.ObjectId | string;
export type EventDocument = ICalendarEvent;
