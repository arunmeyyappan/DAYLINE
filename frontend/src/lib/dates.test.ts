import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addDaysKey,
  addMonthsKey,
  combineDateTime,
  describeDue,
  describeRemaining,
  diffDays,
  endOfMonthKey,
  endOfWeekKey,
  formatFullDate,
  formatLongDate,
  formatShortDate,
  fromDateTimeLocalValue,
  minutesToTimeValue,
  monthGrid,
  parseDateKey,
  relativeTime,
  startOfMonthKey,
  startOfWeekKey,
  timeToMinutesValue,
  toDateKey,
  toDateTimeLocalValue,
  todayKey,
  weekDays,
  weekdayLabels,
} from './dates';

describe('date key helpers', () => {
  it('formats dates as local calendar keys without UTC shifting', () => {
    expect(toDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toDateKey(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31');
  });

  it('round-trips keys through parseDateKey', () => {
    expect(toDateKey(parseDateKey('2026-07-04'))).toBe('2026-07-04');
    expect(parseDateKey('2026-07-04').getFullYear()).toBe(2026);
    expect(parseDateKey('2026-07-04').getMonth()).toBe(6);
    expect(parseDateKey('2026-07-04').getDate()).toBe(4);
  });

  it('todayKey matches toDateKey of now', () => {
    expect(todayKey()).toBe(toDateKey(new Date()));
  });

  it('adds days across month, year and leap boundaries', () => {
    expect(addDaysKey('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDaysKey('2024-02-29', 1)).toBe('2024-03-01');
    expect(addDaysKey('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDaysKey('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('adds months clamping to the end of shorter months', () => {
    expect(addMonthsKey('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsKey('2026-03-15', -1)).toBe('2026-02-15');
  });

  it('computes calendar day differences', () => {
    expect(diffDays('2026-12-30', '2027-01-02')).toBe(3);
    expect(diffDays('2026-12-20', '2026-12-20')).toBe(0);
    expect(diffDays('2026-12-21', '2026-12-20')).toBe(-1);
  });

  it('finds week boundaries for Monday and Sunday week starts', () => {
    // 2026-12-20 is a Sunday.
    expect(startOfWeekKey('2026-12-20', 1)).toBe('2026-12-14');
    expect(endOfWeekKey('2026-12-20', 1)).toBe('2026-12-20');
    expect(startOfWeekKey('2026-12-20', 0)).toBe('2026-12-20');
    expect(endOfWeekKey('2026-12-20', 0)).toBe('2026-12-26');
  });

  it('finds month boundaries including leap years', () => {
    expect(startOfMonthKey('2026-03-17')).toBe('2026-03-01');
    expect(endOfMonthKey('2024-02-10')).toBe('2024-02-29');
    expect(endOfMonthKey('2026-12-31')).toBe('2026-12-31');
  });

  it('builds a six-week month grid honouring week start', () => {
    // 2026-12-01 is a Tuesday.
    const mondayGrid = monthGrid('2026-12-15', 1);
    expect(mondayGrid).toHaveLength(42);
    expect(mondayGrid[0]).toEqual({ key: '2026-11-30', day: 30, inMonth: false });
    expect(mondayGrid[1]).toEqual({ key: '2026-12-01', day: 1, inMonth: true });
    expect(mondayGrid.filter((cell) => cell.inMonth)).toHaveLength(31);
    expect(mondayGrid[mondayGrid.length - 1]?.key).toBe('2027-01-10');

    const sundayGrid = monthGrid('2026-12-15', 0);
    expect(sundayGrid).toHaveLength(42);
    expect(sundayGrid[0]).toEqual({ key: '2026-11-29', day: 29, inMonth: false });
    expect(sundayGrid.filter((cell) => cell.inMonth)).toHaveLength(31);
  });

  it('returns seven week day keys and matching weekday labels', () => {
    const mondayWeek = weekDays('2026-12-20', 1);
    expect(mondayWeek).toHaveLength(7);
    expect(mondayWeek[0]).toBe('2026-12-14');
    expect(mondayWeek[6]).toBe('2026-12-20');

    const sundayWeek = weekDays('2026-12-20', 0);
    expect(sundayWeek[0]).toBe('2026-12-20');
    expect(sundayWeek[6]).toBe('2026-12-26');

    expect(weekdayLabels(1)[0]).toBe('Mon');
    expect(weekdayLabels(1)[6]).toBe('Sun');
    expect(weekdayLabels(0)[0]).toBe('Sun');
    expect(weekdayLabels(0)[6]).toBe('Sat');
  });
});

describe('date formatting and time helpers', () => {
  it('formats readable dates', () => {
    expect(formatLongDate('2026-12-20')).toBe('Sunday, 20 December');
    expect(formatFullDate('2026-12-20')).toBe('Sunday, 20 December 2026');
    expect(formatShortDate('2026-12-20')).toBe('20 Dec');
  });

  it('converts between HH:mm strings and minutes', () => {
    expect(timeToMinutesValue('00:00')).toBe(0);
    expect(timeToMinutesValue('09:30')).toBe(570);
    expect(timeToMinutesValue('23:45')).toBe(1425);
    expect(minutesToTimeValue(570)).toBe('09:30');
    expect(minutesToTimeValue(720)).toBe('12:00');
  });

  it('clamps minutesToTimeValue to a valid day', () => {
    expect(minutesToTimeValue(-10)).toBe('00:00');
    expect(minutesToTimeValue(24 * 60)).toBe('23:59');
    expect(minutesToTimeValue(99999)).toBe('23:59');
    expect(minutesToTimeValue(9.6)).toBe('00:10');
  });

  it('combines a date key and time into a local Date', () => {
    const result = combineDateTime('2026-12-20', '14:30');
    expect(result.getFullYear()).toBe(2026);
    expect(result.getMonth()).toBe(11);
    expect(result.getDate()).toBe(20);
    expect(result.getHours()).toBe(14);
    expect(result.getMinutes()).toBe(30);
  });

  it('describes due dates relative to today', () => {
    expect(describeDue(null, null, '2026-12-20')).toBe('No due date');
    expect(describeDue('2026-12-20', null, '2026-12-20')).toBe('Today');
    expect(describeDue('2026-12-20', '14:30', '2026-12-20')).toBe('Today · 14:30');
    expect(describeDue('2026-12-20', '14:30', '2026-12-20', '12h')).toBe('Today · 2:30 PM');
    expect(describeDue('2026-12-21', '09:00', '2026-12-20')).toBe('Tomorrow · 09:00');
    expect(describeDue('2026-12-19', null, '2026-12-20')).toBe('Yesterday');
    expect(describeDue('2026-12-23', null, '2026-12-20')).toBe('Wednesday');
    expect(describeDue('2026-12-30', null, '2026-12-20')).toBe('30 Dec');
    expect(describeDue('2027-01-05', null, '2026-12-20')).toBe('5 Jan 2027');
  });

  it('describes remaining durations', () => {
    const now = new Date('2026-12-20T10:00:00');
    const at = (seconds: number) => new Date(now.getTime() + seconds * 1000);
    expect(describeRemaining(at(-30), now)).toBe('Now');
    expect(describeRemaining(at(0), now)).toBe('Now');
    expect(describeRemaining(at(30), now)).toBe('Less than a minute');
    expect(describeRemaining(at(90), now)).toBe('2m');
    expect(describeRemaining(at(300), now)).toBe('5m');
    expect(describeRemaining(at(90 * 60), now)).toBe('1h 30m');
    expect(describeRemaining(at(120 * 60), now)).toBe('2h');
    expect(describeRemaining(at(25 * 3600), now)).toBe('1d 1h');
  });

  it('round-trips datetime-local values', () => {
    expect(toDateTimeLocalValue(null)).toBe('');
    expect(toDateTimeLocalValue('not-a-date')).toBe('');
    expect(fromDateTimeLocalValue('')).toBeNull();
    expect(fromDateTimeLocalValue('not-a-date')).toBeNull();

    const local = new Date(2026, 0, 2, 9, 5, 0, 0);
    const iso = local.toISOString();
    expect(toDateTimeLocalValue(iso)).toBe('2026-01-02T09:05');
    expect(fromDateTimeLocalValue(toDateTimeLocalValue(iso))).toBe(iso);
  });
});

describe('relativeTime', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('formats recent timestamps relative to now', () => {
    const now = new Date('2026-12-20T12:00:00.000Z');
    vi.useFakeTimers();
    vi.setSystemTime(now);

    const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
    expect(relativeTime(ago(20 * 1000))).toBe('Just now');
    expect(relativeTime(ago(5 * 60 * 1000))).toBe('5m ago');
    expect(relativeTime(ago(2 * 3600 * 1000))).toBe('2h ago');
    expect(relativeTime(ago(3 * 24 * 3600 * 1000))).toBe('3d ago');
    expect(relativeTime(ago(30 * 24 * 3600 * 1000))).toBe('20 Nov');
  });
});
