/**
 * Explicit opt-in demo data seeder.
 *
 * Usage: npm run seed   (from the repository root or backend workspace)
 *
 * This script ONLY manages the dedicated demo account below. It never touches
 * other accounts. Running it again resets the demo account to a fresh sample
 * dataset. Pass `--force` to allow seeding when NODE_ENV=production.
 */
import bcrypt from 'bcryptjs';
import type { Types } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { env } from '../config/env';
import type { Recurrence, TaskCategory } from '../constants';
import {
  CalendarEvent,
  DailyStatistics,
  FocusSession,
  Note,
  Notification,
  Project,
  Task,
  User,
  UserSettings,
  defaultSettings,
} from '../models';
import { recomputeDay } from '../services/statsService';
import { addDays, localDateString } from '../utils/date';

export const DEMO_EMAIL = 'demo@dayline.app';
export const DEMO_PASSWORD = 'DaylineDemo123!';
const DEMO_NAME = 'Demo Explorer';
const DEMO_TIMEZONE = 'UTC';
const DEMO_DAILY_FOCUS_GOAL = 60;

type Priority = 'low' | 'medium' | 'high' | 'urgent';

const PRIORITY_RANK: Record<Priority, number> = {
  low: 0,
  medium: 1,
  high: 2,
  urgent: 3,
};

type ProjectKey = 'client' | 'thesis' | 'personal';

const seedProjects: Array<{
  key: ProjectKey;
  name: string;
  color: string;
}> = [
  { key: 'client', name: 'Client Website', color: '#5BA7F7' },
  { key: 'thesis', name: 'Thesis', color: '#E8A34D' },
  { key: 'personal', name: 'Personal', color: '#48B88A' },
];

interface SeedTask {
  key: string;
  title: string;
  description?: string;
  dueOffset: number | null;
  dueTime?: string;
  priority: Priority;
  category: TaskCategory;
  project?: ProjectKey;
  tags?: string[];
  subtasks?: Array<{ title: string; completed?: boolean }>;
  recurrence?: Recurrence;
  completedOffset?: number;
}

const seedTasks: SeedTask[] = [
  // Completed sample tasks
  {
    key: 'wireframes',
    title: 'Finalise homepage wireframes',
    description: 'Lock the layout for the client homepage before development starts.',
    dueOffset: -3,
    priority: 'high',
    category: 'development',
    project: 'client',
    tags: ['design', 'client'],
    subtasks: [
      { title: 'Desktop layout', completed: true },
      { title: 'Mobile layout', completed: true },
    ],
    completedOffset: -2,
  },
  {
    key: 'lit-review',
    title: 'Write literature review outline',
    dueOffset: -2,
    priority: 'medium',
    category: 'learning',
    project: 'thesis',
    completedOffset: -2,
  },
  {
    key: 'expense-report',
    title: 'Submit expense report',
    dueOffset: -1,
    priority: 'high',
    category: 'work',
    completedOffset: -1,
  },
  {
    key: 'review-prs',
    title: 'Review pull requests',
    description: 'Check the open pull requests from the team and leave feedback.',
    dueOffset: 0,
    dueTime: '11:00',
    priority: 'high',
    category: 'development',
    project: 'client',
    tags: ['code-review'],
    completedOffset: 0,
  },
  {
    key: 'repo-setup',
    title: 'Set up project repository',
    dueOffset: -6,
    priority: 'medium',
    category: 'development',
    project: 'client',
    completedOffset: -6,
  },
  {
    key: 'read-chapter',
    title: 'Read chapter 4 — research methods',
    dueOffset: -4,
    priority: 'medium',
    category: 'learning',
    project: 'thesis',
    completedOffset: -4,
  },
  {
    key: 'grocery-run',
    title: 'Grocery run',
    dueOffset: -1,
    dueTime: '18:30',
    priority: 'low',
    category: 'errands',
    completedOffset: -1,
  },
  {
    key: 'thesis-proposal',
    title: 'Draft thesis proposal',
    dueOffset: -9,
    priority: 'high',
    category: 'learning',
    project: 'thesis',
    completedOffset: -8,
  },

  // Pending sample tasks
  {
    key: 'polish-dashboard',
    title: 'Polish dashboard responsive layout',
    description: 'Make sure every dashboard widget works from phone to desktop.',
    dueOffset: 0,
    dueTime: '14:00',
    priority: 'high',
    category: 'development',
    project: 'client',
    tags: ['design', 'frontend'],
    subtasks: [
      { title: 'Desktop breakpoints', completed: true },
      { title: 'Tablet layout' },
      { title: 'Mobile navigation' },
    ],
  },
  {
    key: 'client-demo-agenda',
    title: 'Prepare client demo agenda',
    dueOffset: 0,
    dueTime: '16:30',
    priority: 'urgent',
    category: 'work',
    project: 'client',
    tags: ['client'],
  },
  {
    key: 'renew-books',
    title: 'Renew library books',
    dueOffset: 0,
    priority: 'low',
    category: 'errands',
  },
  {
    key: 'revise-chapter',
    title: 'Revise chapter 2 draft',
    description: 'Tighten the argument and add the missing citations.',
    dueOffset: 1,
    dueTime: '10:00',
    priority: 'high',
    category: 'learning',
    project: 'thesis',
    subtasks: [{ title: 'Tighten introduction' }, { title: 'Add citations' }],
  },
  {
    key: 'send-invoice',
    title: 'Send invoice for milestone 1',
    dueOffset: 2,
    dueTime: '12:00',
    priority: 'medium',
    category: 'work',
    project: 'client',
  },
  {
    key: 'weekend-hike',
    title: 'Plan weekend hike',
    dueOffset: 3,
    priority: 'low',
    category: 'personal',
    project: 'personal',
    tags: ['weekend'],
  },
  {
    key: 'progress-report',
    title: 'Submit thesis progress report',
    dueOffset: 5,
    dueTime: '17:00',
    priority: 'urgent',
    category: 'learning',
    project: 'thesis',
  },
  {
    key: 'dentist',
    title: 'Book dentist appointment',
    dueOffset: -1,
    priority: 'medium',
    category: 'health',
    project: 'personal',
  },
  {
    key: 'portfolio',
    title: 'Update portfolio case study',
    dueOffset: -2,
    priority: 'high',
    category: 'development',
    project: 'personal',
    tags: ['portfolio'],
  },
  {
    key: 'design-article',
    title: 'Read article on design systems',
    dueOffset: null,
    priority: 'low',
    category: 'learning',
    tags: ['reading'],
  },
];

interface SeedEvent {
  offset: number;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  category: TaskCategory;
  location?: string;
  reminderMinutes?: number;
}

const seedEvents: SeedEvent[] = [
  {
    offset: 0,
    title: 'Deep work — website build',
    description: 'No meetings, no notifications. Just the build.',
    startTime: '09:00',
    endTime: '11:00',
    category: 'development',
    location: 'Studio',
    reminderMinutes: 10,
  },
  {
    offset: 0,
    title: 'Client check-in call',
    startTime: '13:00',
    endTime: '13:45',
    category: 'work',
    location: 'Video call',
    reminderMinutes: 15,
  },
  {
    offset: 0,
    title: 'Thesis reading block',
    startTime: '15:00',
    endTime: '16:00',
    category: 'learning',
    location: 'Library',
    reminderMinutes: 15,
  },
  {
    offset: 1,
    title: 'Thesis advisor meeting',
    startTime: '10:00',
    endTime: '10:45',
    category: 'learning',
    location: 'Room 204',
    reminderMinutes: 30,
  },
  {
    offset: 1,
    title: 'Evening gym session',
    startTime: '18:00',
    endTime: '19:00',
    category: 'health',
    location: 'Campus gym',
  },
  {
    offset: 2,
    title: 'Project milestone review',
    startTime: '11:00',
    endTime: '12:00',
    category: 'work',
    location: 'Video call',
    reminderMinutes: 10,
  },
  {
    offset: 3,
    title: 'Design review — mobile screens',
    startTime: '14:00',
    endTime: '15:30',
    category: 'development',
    location: 'Studio',
    reminderMinutes: 15,
  },
  {
    offset: -1,
    title: 'Weekly team standup',
    startTime: '09:30',
    endTime: '10:00',
    category: 'work',
    location: 'Video call',
  },
  {
    offset: -2,
    title: 'Library study session',
    startTime: '16:00',
    endTime: '18:00',
    category: 'learning',
    location: 'Library',
  },
];

interface SeedFocus {
  offset: number;
  /** Fixed UTC start time for past days (HH:mm). */
  startTime?: string;
  /** For today: minutes before "now" that the session started. */
  minutesAgo?: number;
  type: 'focus' | 'short_break' | 'long_break';
  plannedMinutes: number;
  taskKey?: string;
  status?: 'completed' | 'cancelled';
}

const seedFocusSessions: SeedFocus[] = [
  // Today — two completed focus blocks (50 minutes) and a short break.
  { offset: 0, minutesAgo: 125, type: 'short_break', plannedMinutes: 5 },
  {
    offset: 0,
    minutesAgo: 95,
    type: 'focus',
    plannedMinutes: 25,
    taskKey: 'polish-dashboard',
  },
  {
    offset: 0,
    minutesAgo: 45,
    type: 'focus',
    plannedMinutes: 25,
    taskKey: 'revise-chapter',
  },

  // Yesterday — 75 focused minutes, reaching the 60-minute demo goal.
  {
    offset: -1,
    startTime: '09:00',
    type: 'focus',
    plannedMinutes: 25,
    taskKey: 'polish-dashboard',
  },
  { offset: -1, startTime: '09:30', type: 'short_break', plannedMinutes: 5 },
  {
    offset: -1,
    startTime: '10:00',
    type: 'focus',
    plannedMinutes: 25,
    taskKey: 'revise-chapter',
  },
  {
    offset: -1,
    startTime: '11:00',
    type: 'focus',
    plannedMinutes: 25,
    taskKey: 'client-demo-agenda',
  },
  { offset: -1, startTime: '11:30', type: 'long_break', plannedMinutes: 15 },

  // Two days ago — 50 focused minutes plus a cancelled attempt.
  {
    offset: -2,
    startTime: '10:00',
    type: 'focus',
    plannedMinutes: 25,
    taskKey: 'polish-dashboard',
  },
  { offset: -2, startTime: '10:30', type: 'short_break', plannedMinutes: 5 },
  {
    offset: -2,
    startTime: '11:30',
    type: 'focus',
    plannedMinutes: 25,
    taskKey: 'send-invoice',
  },
  {
    offset: -2,
    startTime: '16:00',
    type: 'focus',
    plannedMinutes: 25,
    taskKey: 'polish-dashboard',
    status: 'cancelled',
  },

  // Three days ago.
  {
    offset: -3,
    startTime: '09:00',
    type: 'focus',
    plannedMinutes: 25,
    taskKey: 'revise-chapter',
  },
  {
    offset: -3,
    startTime: '10:00',
    type: 'focus',
    plannedMinutes: 25,
    taskKey: 'portfolio',
  },

  // Four days ago.
  {
    offset: -4,
    startTime: '09:00',
    type: 'focus',
    plannedMinutes: 25,
    taskKey: 'read-chapter',
  },
  { offset: -4, startTime: '09:30', type: 'short_break', plannedMinutes: 5 },

  // Six days ago (separate from the current five-day streak).
  {
    offset: -6,
    startTime: '14:00',
    type: 'focus',
    plannedMinutes: 25,
    taskKey: 'expense-report',
  },

  // Older six-day run: 8–13 days ago.
  ...[-8, -9, -10, -11, -12, -13].map<SeedFocus>((offset, index) => ({
    offset,
    startTime: '08:30',
    type: 'focus',
    plannedMinutes: 20,
    taskKey: ['polish-dashboard', 'revise-chapter', 'send-invoice'][index % 3],
  })),
];

const seedNotes = [
  {
    title: 'Demo data notice',
    content:
      'This account is pre-filled with sample demo data so you can explore DAYLINE. ' +
      'Tasks, events, focus history, notes and projects here are examples only. ' +
      'Create your own account for a clean workspace, or delete this demo account from Settings.',
    pinned: true,
  },
  {
    title: 'Thesis sources',
    content:
      'Chapter 2: start with the overview paper, then add two recent studies.\n' +
      'Chapter 4: double-check the citation format before submitting.',
    pinned: true,
  },
  {
    title: 'Client feedback — round 1',
    content:
      '• Keep the hero section simple.\n' +
      '• Show pricing on the homepage.\n' +
      '• Make sure the mobile navigation feels quick.',
    pinned: false,
  },
  {
    title: 'Ideas parking lot',
    content:
      'Try a weekly review ritual every Sunday evening. ' +
      'Block two deep-work sessions before lunch.',
    pinned: false,
  },
];

async function removeDemoData(userId: Types.ObjectId): Promise<void> {
  await Promise.all([
    Task.deleteMany({ userId }),
    CalendarEvent.deleteMany({ userId }),
    FocusSession.deleteMany({ userId }),
    Note.deleteMany({ userId }),
    Notification.deleteMany({ userId }),
    Project.deleteMany({ userId }),
    DailyStatistics.deleteMany({ userId }),
    UserSettings.deleteMany({ userId }),
  ]);
  await User.deleteOne({ _id: userId });
}

async function seed(): Promise<void> {
  if (env.isProduction && !process.argv.includes('--force')) {
    throw new Error(
      'Refusing to seed demo data while NODE_ENV=production. Re-run with --force only if you are sure.',
    );
  }

  await connectDatabase();
  try {
    const existing = await User.findOne({ email: DEMO_EMAIL });
    if (existing) {
      console.log(
        `[seed] Existing demo account (${DEMO_EMAIL}) found — resetting only its data. Other accounts are untouched.`,
      );
      await removeDemoData(existing._id);
    }

    const now = new Date();
    const today = localDateString(now, DEMO_TIMEZONE);
    const dateAt = (offset: number) => addDays(today, offset);
    const atUtc = (date: string, time: string) =>
      new Date(`${date}T${time}:00.000Z`);

    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    const demoUser = await User.create({
      name: DEMO_NAME,
      email: DEMO_EMAIL,
      passwordHash,
      timezone: DEMO_TIMEZONE,
      emailVerified: true,
    });

    await UserSettings.create({
      userId: demoUser._id,
      ...defaultSettings(),
      dailyFocusGoalMinutes: DEMO_DAILY_FOCUS_GOAL,
    });

    // Projects
    const projectDocs = await Project.insertMany(
      seedProjects.map((project) => ({
        userId: demoUser._id,
        name: project.name,
        color: project.color,
      })),
    );
    const projectIdByKey = new Map<ProjectKey, Types.ObjectId>();
    seedProjects.forEach((project, index) => {
      projectIdByKey.set(project.key, projectDocs[index]._id);
    });

    // Tasks
    const taskWrites = seedTasks.map((task) => {
      const completedOn =
        task.completedOffset === undefined ? null : dateAt(task.completedOffset);
      return {
        userId: demoUser._id,
        projectId: task.project ? projectIdByKey.get(task.project) : null,
        title: task.title,
        description: task.description ?? '',
        dueDate: task.dueOffset === null ? null : dateAt(task.dueOffset),
        dueTime: task.dueTime ?? null,
        priority: task.priority,
        priorityRank: PRIORITY_RANK[task.priority],
        category: task.category,
        tags: task.tags ?? [],
        recurrence: task.recurrence ?? 'none',
        status: completedOn ? 'completed' : 'pending',
        completedAt: completedOn ? atUtc(completedOn, '16:00') : null,
        completedOn,
        subtasks: (task.subtasks ?? []).map((subtask) => ({
          title: subtask.title,
          completed: subtask.completed ?? false,
        })),
      };
    });
    const taskDocs = await Task.insertMany(taskWrites);
    const taskIdByKey = new Map<string, Types.ObjectId>();
    seedTasks.forEach((task, index) => {
      taskIdByKey.set(task.key, taskDocs[index]._id);
    });

    // Events
    const eventDocs = await CalendarEvent.insertMany(
      seedEvents.map((event) => ({
        userId: demoUser._id,
        title: event.title,
        description: event.description ?? '',
        date: dateAt(event.offset),
        startTime: event.startTime,
        endTime: event.endTime,
        location: event.location ?? '',
        category: event.category,
        reminderMinutes: event.reminderMinutes ?? null,
      })),
    );

    // Focus sessions
    const focusWrites = seedFocusSessions.map((session) => {
      const date = dateAt(session.offset);
      let startedAt: Date;
      if (session.offset === 0 && session.minutesAgo !== undefined) {
        startedAt = new Date(now.getTime() - session.minutesAgo * 60_000);
      } else {
        startedAt = atUtc(date, session.startTime ?? '09:00');
      }
      const status = session.status ?? 'completed';
      const endedAt = new Date(
        startedAt.getTime() +
          (status === 'cancelled' ? 5 : session.plannedMinutes) * 60_000,
      );
      return {
        userId: demoUser._id,
        taskId: session.taskKey
          ? (taskIdByKey.get(session.taskKey) ?? null)
          : null,
        type: session.type,
        plannedMinutes: session.plannedMinutes,
        startedAt,
        endedAt,
        pausedAt: null,
        totalPausedMs: 0,
        durationMinutes: status === 'cancelled' ? 0 : session.plannedMinutes,
        status,
        date,
      };
    });
    const focusDocs = await FocusSession.insertMany(focusWrites);

    // Notes
    const noteDocs = await Note.insertMany(
      seedNotes.map((note) => ({
        userId: demoUser._id,
        title: note.title,
        content: note.content,
        pinned: note.pinned,
      })),
    );

    // Notifications (welcome message + yesterday's goal milestone)
    const notificationDocs = await Notification.insertMany([
      {
        userId: demoUser._id,
        type: 'system',
        title: 'Welcome to DAYLINE',
        body: 'Your demo workspace is ready. Explore tasks, calendar, focus and analytics.',
        link: '/',
        read: true,
      },
      {
        userId: demoUser._id,
        type: 'focus',
        title: 'Daily focus goal reached',
        body: `You focused for 75 minutes on ${dateAt(-1)}. Goal complete — nicely done.`,
        link: `/focus?goal=${dateAt(-1)}`,
        read: false,
      },
    ]);

    // Refresh materialised daily snapshots for every day with demo activity.
    const touchedDates = new Set<string>();
    for (const task of taskWrites) {
      if (task.dueDate) touchedDates.add(task.dueDate);
      if (task.completedOn) touchedDates.add(task.completedOn);
    }
    for (const event of eventDocs) touchedDates.add(event.date);
    for (const focus of focusDocs) touchedDates.add(focus.date);
    const sortedDates = Array.from(touchedDates).sort();
    for (const date of sortedDates) {
      await recomputeDay(demoUser._id, date, DEMO_TIMEZONE);
    }

    console.log('\nDAYLINE demo data seeded successfully — DEMO DATA ONLY.');
    console.log('  This sample account is separate from any real accounts you create.');
    console.log(`  Email:    ${DEMO_EMAIL}`);
    console.log(`  Password: ${DEMO_PASSWORD}`);
    console.log(
      `  Seeded:   ${taskDocs.length} tasks, ${eventDocs.length} events, ` +
        `${focusDocs.length} focus sessions, ${noteDocs.length} notes, ` +
        `${projectDocs.length} projects, ${notificationDocs.length} notifications`,
    );
    console.log(
      '  Running `npm run seed` again resets this demo account only.\n',
    );
  } finally {
    await disconnectDatabase();
  }
}

seed().catch((error: unknown) => {
  console.error(
    '\n[seed] Failed to seed demo data:',
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
});
