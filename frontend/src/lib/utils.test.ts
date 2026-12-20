import { describe, expect, it } from 'vitest';
import { clamp, cn, computeProductivityScore, firstName, initials, nextId } from './utils';

describe('cn', () => {
  it('merges conditional classes and resolves Tailwind conflicts', () => {
    expect(cn('text-ink', false && 'hidden', undefined, 'font-semibold')).toBe(
      'text-ink font-semibold',
    );
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
  });
});

describe('name helpers', () => {
  it('builds initials from first and last name', () => {
    expect(initials('Ada Lovelace')).toBe('AL');
    expect(initials('Mary Jane Watson')).toBe('MW');
    expect(initials('grace')).toBe('G');
    expect(initials('   ')).toBe('D');
  });

  it('extracts the first name', () => {
    expect(firstName('Ada Lovelace')).toBe('Ada');
    expect(firstName('  Grace   Hopper ')).toBe('Grace');
  });
});

describe('clamp', () => {
  it('bounds values to the given range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(42, 0, 10)).toBe(10);
  });
});

describe('computeProductivityScore', () => {
  it('blends task completion (60%) and focus goal progress (40%)', () => {
    expect(
      computeProductivityScore({
        tasksDue: 10,
        tasksCompleted: 5,
        focusMinutes: 60,
        goalMinutes: 120,
      }),
    ).toBe(50);
  });

  it('scores focus alone on days with no tasks due', () => {
    expect(
      computeProductivityScore({
        tasksDue: 0,
        tasksCompleted: 0,
        focusMinutes: 30,
        goalMinutes: 60,
      }),
    ).toBe(50);
  });

  it('clamps over-achievement to 100', () => {
    expect(
      computeProductivityScore({
        tasksDue: 4,
        tasksCompleted: 10,
        focusMinutes: 999,
        goalMinutes: 60,
      }),
    ).toBe(100);
  });

  it('returns 0 when nothing is logged or the goal is invalid', () => {
    expect(
      computeProductivityScore({
        tasksDue: 0,
        tasksCompleted: 0,
        focusMinutes: 0,
        goalMinutes: 0,
      }),
    ).toBe(0);
    expect(
      computeProductivityScore({
        tasksDue: 5,
        tasksCompleted: 0,
        focusMinutes: 60,
        goalMinutes: 0,
      }),
    ).toBe(0);
  });
});

describe('nextId', () => {
  it('generates unique ids with the requested prefix', () => {
    const first = nextId('dialog');
    const second = nextId('dialog');
    expect(first).toMatch(/^dialog-\d+$/);
    expect(second).not.toBe(first);
  });
});
