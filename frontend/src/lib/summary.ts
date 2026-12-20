import type { CalendarEvent, TaskStats } from '../types';
import { formatMinutes } from './constants';
import { combineDateTime } from './dates';

export function buildDailySummaryText(input: {
  stats: TaskStats;
  focus: { todayMinutes: number; todaySessions: number; goalMinutes: number; goalPercent: number };
  events: CalendarEvent[];
  score: number;
  now: number;
}): string {
  const { stats, focus, events, score, now } = input;
  const hasAny =
    stats.todayTotal > 0 ||
    stats.todayCompleted > 0 ||
    focus.todayMinutes > 0 ||
    events.length > 0;
  if (!hasAny) {
    return 'Nothing is logged for today yet. Add a task, block time for an event, or start a focus session — your summary will build itself from there.';
  }

  const parts: string[] = [];
  if (stats.todayTotal > 0) {
    parts.push(
      `You've completed ${stats.todayCompleted} of ${stats.todayTotal} task${
        stats.todayTotal === 1 ? '' : 's'
      } due today (${stats.todayPercent}%).`,
    );
  } else if (stats.todayCompleted > 0) {
    parts.push(
      `You've completed ${stats.todayCompleted} task${stats.todayCompleted === 1 ? '' : 's'} today.`,
    );
  } else {
    parts.push('No tasks are due today.');
  }

  if (focus.todayMinutes > 0) {
    parts.push(
      `You've logged ${formatMinutes(focus.todayMinutes)} of focus across ${focus.todaySessions} session${
        focus.todaySessions === 1 ? '' : 's'
      } — ${focus.goalPercent}% of your ${formatMinutes(focus.goalMinutes)} daily goal.`,
    );
  } else {
    parts.push(
      `No focus sessions are logged yet; your daily focus goal is ${formatMinutes(focus.goalMinutes)}.`,
    );
  }

  if (events.length > 0) {
    const remaining = events.filter(
      (event) => combineDateTime(event.date, event.endTime).getTime() >= now,
    ).length;
    if (remaining > 0) {
      parts.push(
        `${remaining} of ${events.length} scheduled event${events.length === 1 ? '' : 's'} ${
          remaining === 1 ? 'still remains' : 'still remain'
        } today.`,
      );
    } else {
      parts.push(`All ${events.length} of today's events are wrapped up.`);
    }
  }

  parts.push(`That puts today's productivity score at ${score} out of 100.`);
  return parts.join(' ');
}
