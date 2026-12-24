import type { Recurrence, TaskPriority } from '../constants';
import { addDays, isValidDateString } from './date';

export interface ParsedQuickAdd {
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  priority: TaskPriority | null;
  tags: string[];
  estimateMinutes: number | null;
  recurrence: Recurrence | null;
}

const PRIORITY_ALIASES: Record<string, TaskPriority> = {
  low: 'low',
  medium: 'medium',
  high: 'high',
  urgent: 'urgent',
  p1: 'urgent',
  p2: 'high',
  p3: 'medium',
  p4: 'low',
};

const RECURRENCE_ALIASES: Record<string, Recurrence> = {
  daily: 'daily',
  weekdays: 'weekdays',
  weekly: 'weekly',
  monthly: 'monthly',
  none: 'none',
};

const WEEKDAYS: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

function parseTimeToken(token: string): string | null {
  const match = /^(\d{1,2})(?::(\d{2}))?(am|pm)?$/i.exec(token);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? '0');
  const meridiem = match[3]?.toLowerCase();
  if (!match[3] && !token.includes(':')) return null;
  if (minutes < 0 || minutes > 59) return null;
  if (meridiem) {
    if (hours < 0 || hours > 12) return null;
    if (meridiem === 'am' && hours === 12) hours = 0;
    if (meridiem === 'pm' && hours < 12) hours += 12;
  }
  if (hours < 0 || hours > 23) return null;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function parseEstimate(token: string): number | null {
  const value = token.replace(/^~/, '').replace(/^(est|estimate):/i, '');
  const match = /^(\d+)(m|min|mins|minutes|h|hr|hrs|hours)?$/i.exec(value);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = (match[2] ?? 'm').toLowerCase();
  const minutes = unit.startsWith('h') ? amount * 60 : amount;
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440) return null;
  return Math.round(minutes);
}

function nextWeekdayFrom(today: string, target: number, forceNextWeek: boolean): string {
  const current = new Date(`${today}T00:00:00.000Z`).getUTCDay();
  let delta = (target - current + 7) % 7;
  if (delta === 0) delta = 7;
  if (forceNextWeek) delta += 7;
  return addDays(today, delta);
}

/**
 * Parses lightweight natural-language task input:
 * `Pay invoice tomorrow at 14:00 !high #finance ~30m !weekly`
 */
export function parseQuickAdd(text: string, today: string): ParsedQuickAdd {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  const titleTokens: string[] = [];
  const tags: string[] = [];
  let dueDate: string | null = null;
  let dueTime: string | null = null;
  let priority: TaskPriority | null = null;
  let estimateMinutes: number | null = null;
  let recurrence: Recurrence | null = null;

  for (let index = 0; index < tokens.length; index += 1) {
    const raw = tokens[index];
    const lower = raw.toLowerCase();

    if (raw.startsWith('#') && raw.length > 1) {
      const tag = raw.slice(1).replace(/[^\w-]/g, '').slice(0, 24);
      if (tag && !tags.some((existing) => existing.toLowerCase() === tag.toLowerCase())) {
        tags.push(tag);
      }
      continue;
    }

    if (raw.startsWith('!')) {
      const key = lower.slice(1).replace(/[^a-z0-9]/g, '');
      if (PRIORITY_ALIASES[key]) {
        priority = PRIORITY_ALIASES[key];
        continue;
      }
      if (RECURRENCE_ALIASES[key]) {
        recurrence = RECURRENCE_ALIASES[key];
        continue;
      }
    }

    if (raw.startsWith('~') || /^(est|estimate):/i.test(raw)) {
      const estimate = parseEstimate(raw);
      if (estimate) {
        estimateMinutes = estimate;
        continue;
      }
    }

    if ((lower === 'at' || lower === '@') && index + 1 < tokens.length) {
      const parsedTime = parseTimeToken(tokens[index + 1]);
      if (parsedTime) {
        dueTime = parsedTime;
        index += 1;
        continue;
      }
    }

    if (raw.startsWith('@')) {
      const value = raw.slice(1);
      const parsedTime = parseTimeToken(value);
      if (parsedTime) {
        dueTime = parsedTime;
        continue;
      }
      if (isValidDateString(value)) {
        dueDate = value;
        continue;
      }
    }

    if (lower === 'today') {
      dueDate = today;
      continue;
    }
    if (lower === 'tomorrow' || lower === 'tmr') {
      dueDate = addDays(today, 1);
      continue;
    }
    if (lower === 'next' && index + 1 < tokens.length) {
      const next = tokens[index + 1].toLowerCase();
      if (next === 'week') {
        dueDate = addDays(today, 7);
        index += 1;
        continue;
      }
      if (WEEKDAYS[next] !== undefined) {
        dueDate = nextWeekdayFrom(today, WEEKDAYS[next], true);
        index += 1;
        continue;
      }
    }
    if (WEEKDAYS[lower] !== undefined) {
      dueDate = nextWeekdayFrom(today, WEEKDAYS[lower], false);
      continue;
    }
    if (lower === 'in' && index + 1 < tokens.length) {
      const match = /^(\d{1,3})d$/i.exec(tokens[index + 1]);
      if (match) {
        dueDate = addDays(today, Number(match[1]));
        index += 1;
        continue;
      }
    }
    const inDays = /^in-(\d{1,3})d$/i.exec(lower);
    if (inDays) {
      dueDate = addDays(today, Number(inDays[1]));
      continue;
    }
    const timeOnly = parseTimeToken(raw);
    if (timeOnly && !dueTime) {
      dueTime = timeOnly;
      continue;
    }

    titleTokens.push(raw);
  }

  if (dueTime && !dueDate) dueDate = today;

  const title = titleTokens.join(' ').trim() || text.trim().slice(0, 200) || 'Untitled task';
  return {
    title: title.slice(0, 200),
    dueDate,
    dueTime,
    priority,
    tags,
    estimateMinutes,
    recurrence,
  };
}
