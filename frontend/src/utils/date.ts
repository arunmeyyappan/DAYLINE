import { format, formatDistanceToNow, isToday, isTomorrow, isYesterday, parseISO, startOfDay, endOfDay, isSameDay, differenceInMinutes, differenceInHours, differenceInDays, addMinutes, isBefore, isAfter } from 'date-fns';
import { utcToZonedTime, formatInTimeZone } from 'date-fns-tz';

// Re-export date-fns format for direct use
export { format } from 'date-fns';

const USER_TIMEZONE = typeof window !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC';

export function getUserTimezone(): string {
  return USER_TIMEZONE;
}

export function toUserTimezone(date: Date | string): Date {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return utcToZonedTime(d, USER_TIMEZONE);
}

export function formatInUserTimezone(date: Date | string, formatStr: string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return formatInTimeZone(d, USER_TIMEZONE, formatStr);
}

export function formatTime(date: Date | string, use24h = true): string {
  return formatInUserTimezone(date, use24h ? 'HH:mm' : 'h:mm a');
}

export function formatDate(date: Date | string, includeYear = true): string {
  return formatInUserTimezone(date, includeYear ? 'MMM d, yyyy' : 'MMM d');
}

export function formatDateTime(date: Date | string, use24h = true): string {
  return formatInUserTimezone(date, use24h ? 'MMM d, yyyy HH:mm' : 'MMM d, yyyy h:mm a');
}

export function formatRelativeTime(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return formatDistanceToNow(d, { addSuffix: true });
}

export function formatDayName(date: Date | string): string {
  return formatInUserTimezone(date, 'EEEE');
}

export function formatShortDayName(date: Date | string): string {
  return formatInUserTimezone(date, 'EEE');
}

export function formatMonthYear(date: Date | string): string {
  return formatInUserTimezone(date, 'MMMM yyyy');
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 22) return 'Good evening';
  return 'Good night';
}

export function isSameDayAs(date1: Date | string, date2: Date | string): boolean {
  const d1 = typeof date1 === 'string' ? parseISO(date1) : date1;
  const d2 = typeof date2 === 'string' ? parseISO(date2) : date2;
  return isSameDay(d1, d2);
}

export function isOverdue(date: Date | string): boolean {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return isBefore(endOfDay(d), new Date());
}

export function isDueToday(date: Date | string): boolean {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return isToday(d);
}

export function isDueTomorrow(date: Date | string): boolean {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return isTomorrow(d);
}

export function getTimeUntil(date: Date | string): { days: number; hours: number; minutes: number; totalMinutes: number } {
  const target = typeof date === 'string' ? parseISO(date) : date;
  const now = new Date();
  
  if (isAfter(now, target)) {
    return { days: 0, hours: 0, minutes: 0, totalMinutes: 0 };
  }
  
  const totalMinutes = differenceInMinutes(target, now);
  const days = differenceInDays(target, now);
  const hours = differenceInHours(target, now) % 24;
  const minutes = totalMinutes % 60;
  
  return { days, hours, minutes, totalMinutes };
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (remainingMinutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${remainingMinutes}m`;
}

export function formatDurationLong(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} minute${minutes !== 1 ? 's' : ''}`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (remainingMinutes === 0) {
    return `${hours} hour${hours !== 1 ? 's' : ''}`;
  }
  return `${hours} hour${hours !== 1 ? 's' : ''} ${remainingMinutes} minute${remainingMinutes !== 1 ? 's' : ''}`;
}

export function getStartOfDay(date: Date | string): Date {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return startOfDay(d);
}

export function getEndOfDay(date: Date | string): Date {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return endOfDay(d);
}

export function addMinutesToDate(date: Date | string, minutes: number): Date {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return addMinutes(d, minutes);
}

export function parseTimeString(timeStr: string): { hours: number; minutes: number } | null {
  const match = timeStr.match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/i);
  if (!match) return null;
  
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const meridiem = match[3]?.toLowerCase();
  
  if (meridiem === 'pm' && hours !== 12) hours += 12;
  if (meridiem === 'am' && hours === 12) hours = 0;
  
  return { hours, minutes };
}

export function createDateWithTime(date: Date, hours: number, minutes: number): Date {
  const result = new Date(date);
  result.setHours(hours, minutes, 0, 0);
  return result;
}