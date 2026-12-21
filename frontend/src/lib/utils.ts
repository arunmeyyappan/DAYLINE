import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function initials(name?: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'D';
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

export function firstName(name?: string | null): string {
  const trimmed = (name ?? '').trim();
  return trimmed.split(/\s+/)[0] || trimmed || 'there';
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Same transparent formula the API uses for the daily productivity score. */
export function computeProductivityScore(input: {
  tasksDue: number;
  tasksCompleted: number;
  focusMinutes: number;
  goalMinutes: number;
}): number {
  const focusRate =
    input.goalMinutes > 0
      ? clamp(input.focusMinutes / input.goalMinutes, 0, 1)
      : 0;
  if (input.tasksDue > 0) {
    const taskRate = clamp(input.tasksCompleted / input.tasksDue, 0, 1);
    return Math.round((taskRate * 0.6 + focusRate * 0.4) * 100);
  }
  return Math.round(focusRate * 100);
}

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Stable unique id for dialog titles / aria attributes. */
let idCounter = 0;
export function nextId(prefix = 'dayline'): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}
