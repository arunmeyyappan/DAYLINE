import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Notification } from '../models';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
  registerTestUser,
  type RegisteredUser,
} from './helpers';

let user: RegisteredUser;

const WIDGET_IDS = [
  'progress',
  'schedule',
  'timer',
  'productivity',
  'upcoming',
  'quickActions',
  'summary',
  'notes',
  'miniCalendar',
  'goals',
];

beforeAll(async () => {
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
  user = await registerTestUser({ timezone: 'UTC' });
});

afterAll(async () => {
  await disconnectTestDatabase();
});

describe('user settings', () => {
  it('returns complete defaults with normalised dashboard widgets', async () => {
    const response = await user.agent.get('/api/settings');
    expect(response.status).toBe(200);
    const settings = response.body.data.settings;
    expect(settings).toMatchObject({
      theme: 'light',
      accentColor: 'indigo',
      accessibility: {
        reducedMotion: false,
        highContrast: false,
        fontScale: 'md',
      },
      timezoneAutoSync: true,
      weekStartsOn: 1,
      timeFormat: '24h',
      focus: {
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        longBreakInterval: 4,
        autoStartBreaks: false,
        idleDetection: true,
      },
      dailyFocusGoalMinutes: 120,
      weeklyFocusGoalMinutes: 600,
      notifications: {
        taskReminders: true,
        eventReminders: true,
        focusReminders: true,
        browserNotifications: false,
      },
    });
    expect(settings.id).toEqual(expect.any(String));
    expect(settings.dashboardWidgets).toEqual(
      WIDGET_IDS.map((id, index) => ({
        id,
        visible: true,
        order: index,
        size: id === 'summary' ? 'full' : id === 'miniCalendar' ? 'medium' : 'medium',
      })),
    );

    // Reading twice does not duplicate or reshuffle widgets.
    const second = await user.agent.get('/api/settings');
    expect(second.body.data.settings.dashboardWidgets).toEqual(
      settings.dashboardWidgets,
    );
  });

  it('partially updates appearance, focus durations, goal and notifications', async () => {
    const updated = await user.agent.patch('/api/settings').send({
      theme: 'dark',
      weekStartsOn: 0,
      timeFormat: '12h',
      focus: { focusMinutes: 50, shortBreakMinutes: 10 },
      dailyFocusGoalMinutes: 180,
      notifications: { browserNotifications: true, taskReminders: false },
    });
    expect(updated.status).toBe(200);
    expect(updated.body.data.settings).toMatchObject({
      theme: 'dark',
      weekStartsOn: 0,
      timeFormat: '12h',
      focus: {
        focusMinutes: 50,
        shortBreakMinutes: 10,
        longBreakMinutes: 15,
        longBreakInterval: 4,
        autoStartBreaks: false,
        idleDetection: true,
      },
      dailyFocusGoalMinutes: 180,
      weeklyFocusGoalMinutes: 600,
      notifications: {
        taskReminders: false,
        eventReminders: true,
        focusReminders: true,
        browserNotifications: true,
      },
    });

    const persisted = await user.agent.get('/api/settings');
    expect(persisted.body.data.settings).toEqual(updated.body.data.settings);

    // `system` theme is a valid stored preference.
    const system = await user.agent.patch('/api/settings').send({ theme: 'system' });
    expect(system.status).toBe(200);
    expect(system.body.data.settings.theme).toBe('system');

    // /api/auth/me also reflects the stored settings.
    const me = await user.agent.get('/api/auth/me');
    expect(me.body.data.settings.theme).toBe('system');
    expect(me.body.data.settings.focus.focusMinutes).toBe(50);
  });

  it('rejects invalid or empty settings payloads', async () => {
    const cases: Array<{ body: Record<string, unknown>; path: string }> = [
      { body: {}, path: '' },
      { body: { theme: 'blue' }, path: 'theme' },
      { body: { weekStartsOn: 2 }, path: 'weekStartsOn' },
      { body: { timeFormat: '13h' }, path: 'timeFormat' },
      { body: { dailyFocusGoalMinutes: 10 }, path: 'dailyFocusGoalMinutes' },
      { body: { dailyFocusGoalMinutes: 721 }, path: 'dailyFocusGoalMinutes' },
      { body: { dailyFocusGoalMinutes: 90.5 }, path: 'dailyFocusGoalMinutes' },
      { body: { focus: { focusMinutes: 0 } }, path: 'focus.focusMinutes' },
      { body: { focus: { focusMinutes: 181 } }, path: 'focus.focusMinutes' },
      { body: { focus: { shortBreakMinutes: 61 } }, path: 'focus.shortBreakMinutes' },
      { body: { focus: { longBreakMinutes: 0 } }, path: 'focus.longBreakMinutes' },
      { body: { focus: { longBreakInterval: 1 } }, path: 'focus.longBreakInterval' },
      { body: { notifications: { focusReminders: 'yes' } }, path: 'notifications.focusReminders' },
      {
        body: { dashboardWidgets: [{ id: 'unknown', visible: true, order: 0 }] },
        path: 'dashboardWidgets.0.id',
      },
      {
        body: { dashboardWidgets: [{ id: 'timer', visible: 'yes', order: 0 }] },
        path: 'dashboardWidgets.0.visible',
      },
      {
        body: { dashboardWidgets: [{ id: 'timer', visible: true, order: -1 }] },
        path: 'dashboardWidgets.0.order',
      },
    ];

    for (const { body, path } of cases) {
      const response = await user.agent.patch('/api/settings').send(body);
      expect(response.status, JSON.stringify(body)).toBe(422);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      if (path) {
        const paths = response.body.error.details.map(
          (entry: { path: string }) => entry.path,
        );
        expect(paths, JSON.stringify(body)).toContain(path);
      }
    }

    const unchanged = await user.agent.get('/api/settings');
    expect(unchanged.body.data.settings).toMatchObject({
      theme: 'light',
      accentColor: 'indigo',
      accessibility: {
        reducedMotion: false,
        highContrast: false,
        fontScale: 'md',
      },
      timezoneAutoSync: true,
      weekStartsOn: 1,
      timeFormat: '24h',
      dailyFocusGoalMinutes: 120,
    });
  });

  it('reorders, hides and normalises dashboard widgets', async () => {
    const customOrder = [...WIDGET_IDS].reverse();
    const payload = customOrder.map((id, index) => ({
      id,
      visible: id !== 'notes' && id !== 'summary',
      order: index,
      size: id === 'summary' ? 'full' : id === 'miniCalendar' ? 'medium' : 'medium',
    }));

    const updated = await user.agent
      .patch('/api/settings')
      .send({ dashboardWidgets: payload });
    expect(updated.status).toBe(200);
    const widgets = updated.body.data.settings.dashboardWidgets;
    // Backend sorts by order and re-indexes; we verify all widgets present with correct visibility and sequential order
    expect(widgets).toHaveLength(10);
    const receivedIds = widgets.map((w: any) => w.id).sort();
    const expectedIds = [...WIDGET_IDS].sort();
    expect(receivedIds).toEqual(expectedIds);
    expect(widgets.map((w: any) => w.order)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const widgetMap = new Map(widgets.map((w: any) => [w.id, w]));
    expect(widgetMap.get('notes').visible).toBe(false);
    expect(widgetMap.get('summary').visible).toBe(false);
    expect(widgetMap.get('timer').visible).toBe(true);
    expect(widgetMap.get('progress').visible).toBe(true);
    expect(widgetMap.get('miniCalendar').visible).toBe(true);
    expect(widgetMap.get('goals').visible).toBe(true);
    expect(widgetMap.get('summary').size).toBe('full');
    expect(widgetMap.get('miniCalendar').size).toBe('medium');

    // Duplicates are dropped, arbitrary orders are sorted and re-indexed.
    const messy = [
      { id: 'notes', visible: false, order: 5, size: 'medium' },
      { id: 'timer', visible: true, order: 2, size: 'medium' },
      { id: 'timer', visible: false, order: 0, size: 'medium' },
      { id: 'progress', visible: true, order: 9, size: 'medium' },
      ...WIDGET_IDS.filter((id) => !['notes', 'timer', 'progress'].includes(id)).map(
        (id, index) => ({ id, visible: true, order: index + 3, size: id === 'summary' ? 'full' : id === 'miniCalendar' ? 'medium' : 'medium' }),
      ),
    ];
    const messyUpdate = await user.agent
      .patch('/api/settings')
      .send({ dashboardWidgets: messy });
    expect(messyUpdate.status).toBe(200);
    const normalised = messyUpdate.body.data.settings.dashboardWidgets;
    expect(normalised).toHaveLength(10);
    expect(new Set(normalised.map((widget: any) => widget.id)).size).toBe(10);
    expect(normalised.map((widget: any) => widget.order)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
    const byId = new Map(normalised.map((widget: any) => [widget.id, widget]));
    expect(byId.get('notes')).toMatchObject({ visible: false });
    expect(byId.get('timer')).toMatchObject({ visible: true });
    expect(byId.get('progress')).toMatchObject({ visible: true });

    // Sending only one widget keeps all ten present without duplicates.
    const partial = await user.agent.patch('/api/settings').send({
      dashboardWidgets: [{ id: 'timer', visible: false, order: 0, size: 'medium' }],
    });
    expect(partial.status).toBe(200);
    const partialWidgets = partial.body.data.settings.dashboardWidgets;
    expect(partialWidgets).toHaveLength(10);
    expect(partialWidgets.map((widget: any) => widget.id).sort()).toEqual(
      [...WIDGET_IDS].sort(),
    );
    expect(partialWidgets.map((widget: any) => widget.order)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
    const timer = partialWidgets.find((widget: any) => widget.id === 'timer');
    expect(timer.visible).toBe(false);

    const tooMany = await user.agent.patch('/api/settings').send({
      dashboardWidgets: Array.from({ length: 31 }, () => ({
        id: 'timer',
        visible: true,
        order: 0,
        size: 'medium',
      })),
    });
    expect(tooMany.status).toBe(422);
  });

  it('isolates settings between users', async () => {
    const other = await registerTestUser({ timezone: 'UTC' });

    await user.agent
      .patch('/api/settings')
      .send({ theme: 'dark', dailyFocusGoalMinutes: 240, focus: { focusMinutes: 45 } })
      .expect(200);

    const otherSettings = await other.agent.get('/api/settings');
    expect(otherSettings.body.data.settings).toMatchObject({
      theme: 'light',
      dailyFocusGoalMinutes: 120,
      focus: { focusMinutes: 25 },
    });
    expect(otherSettings.body.data.settings.id).not.toBe(user.settings.id);

    await other.agent.patch('/api/settings').send({ theme: 'system' }).expect(200);
    const mine = await user.agent.get('/api/settings');
    expect(mine.body.data.settings.theme).toBe('dark');
  });
});

describe('notifications', () => {
  it('starts with one unread welcome notification and marks it read idempotently', async () => {
    const list = await user.agent.get('/api/notifications');
    expect(list.status).toBe(200);
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.unreadCount).toBe(1);
    expect(list.body.data.pagination).toEqual({
      page: 1,
      limit: 30,
      total: 1,
      pages: 1,
    });
    const welcome = list.body.data.items[0];
    expect(welcome).toMatchObject({ type: 'system', read: false });
    expect(welcome.title.length).toBeGreaterThan(0);
    expect(welcome.id).toEqual(expect.any(String));

    const marked = await user.agent.patch(`/api/notifications/${welcome.id}/read`);
    expect(marked.status).toBe(200);
    expect(marked.body.data.notification.read).toBe(true);

    const markedAgain = await user.agent.patch(`/api/notifications/${welcome.id}/read`);
    expect(markedAgain.status).toBe(200);
    expect(markedAgain.body.data.notification.read).toBe(true);

    const after = await user.agent.get('/api/notifications');
    expect(after.body.data.unreadCount).toBe(0);
    expect(after.body.data.items[0].read).toBe(true);

    const missing = await user.agent.patch(
      '/api/notifications/64b7f0a1a1a1a1a1a1a1a1a1/read',
    );
    expect(missing.status).toBe(404);
    const invalid = await user.agent.patch('/api/notifications/nope/read');
    expect(invalid.status).toBe(422);
  });

  it('filters unread, paginates newest first and marks all read', async () => {
    for (let index = 1; index <= 4; index += 1) {
      await Notification.create({
        userId: user.id,
        type: 'task',
        title: `Reminder ${index}`,
        body: `Body ${index}`,
        link: `/tasks?focus=${index}`,
        read: index === 1,
      });
    }

    const all = await user.agent.get('/api/notifications?limit=100');
    expect(all.status).toBe(200);
    // Welcome notification + 4 inserted (one of which is already read).
    expect(all.body.data.pagination.total).toBe(5);
    expect(all.body.data.items).toHaveLength(5);
    expect(all.body.data.unreadCount).toBe(4);
    expect(all.body.data.items[0].title).toBe('Reminder 4');
    expect(all.body.data.items[4].type).toBe('system');

    const unread = await user.agent.get('/api/notifications?unreadOnly=true');
    expect(unread.status).toBe(200);
    expect(unread.body.data.items).toHaveLength(4);
    expect(unread.body.data.pagination.total).toBe(4);
    expect(unread.body.data.unreadCount).toBe(4);
    expect(
      unread.body.data.items.every((item: any) => item.read === false),
    ).toBe(true);
    expect(
      unread.body.data.items.some((item: any) => item.title === 'Reminder 1'),
    ).toBe(false);

    const readOnlyFlagFalse = await user.agent.get(
      '/api/notifications?unreadOnly=false&limit=100',
    );
    expect(readOnlyFlagFalse.body.data.items).toHaveLength(5);

    const page1 = await user.agent.get('/api/notifications?limit=2&page=1');
    const page2 = await user.agent.get('/api/notifications?limit=2&page=2');
    const page3 = await user.agent.get('/api/notifications?limit=2&page=3');
    expect(page1.body.data.items.map((item: any) => item.title)).toEqual([
      'Reminder 4',
      'Reminder 3',
    ]);
    expect(page2.body.data.items.map((item: any) => item.title)).toEqual([
      'Reminder 2',
      'Reminder 1',
    ]);
    expect(page3.body.data.items).toHaveLength(1);
    expect(page3.body.data.items[0].type).toBe('system');
    expect(page1.body.data.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 5,
      pages: 3,
    });

    const badQuery = await user.agent.get('/api/notifications?unreadOnly=maybe');
    expect(badQuery.status).toBe(422);
    const badPage = await user.agent.get('/api/notifications?page=0');
    expect(badPage.status).toBe(422);

    const markedAll = await user.agent.post('/api/notifications/read-all');
    expect(markedAll.status).toBe(200);
    expect(markedAll.body.data).toEqual({ read: true });

    const afterAll = await user.agent.get('/api/notifications?unreadOnly=true');
    expect(afterAll.body.data.items).toHaveLength(0);
    expect(afterAll.body.data.unreadCount).toBe(0);

    const again = await user.agent.post('/api/notifications/read-all');
    expect(again.status).toBe(200);
  });

  it('isolates notifications between users', async () => {
    const other = await registerTestUser({ timezone: 'UTC' });
    await Notification.create({
      userId: user.id,
      type: 'task',
      title: 'Private reminder',
      body: 'Only for the first user',
    });

    const otherList = await other.agent.get('/api/notifications');
    expect(otherList.body.data.pagination.total).toBe(1);
    expect(otherList.body.data.items[0].type).toBe('system');
    expect(otherList.body.data.unreadCount).toBe(1);

    const mine = await user.agent.get('/api/notifications?unreadOnly=true');
    const privateNotification = mine.body.data.items.find(
      (item: any) => item.title === 'Private reminder',
    );
    expect(privateNotification).toBeDefined();

    // Another user cannot mark someone else's notification as read.
    const foreignMark = await other.agent.patch(
      `/api/notifications/${privateNotification.id}/read`,
    );
    expect(foreignMark.status).toBe(404);

    // Their mark-all only affects their own notifications.
    await other.agent.post('/api/notifications/read-all').expect(200);
    const mineAfter = await user.agent.get('/api/notifications?unreadOnly=true');
    expect(mineAfter.body.data.unreadCount).toBe(2);
    expect(
      mineAfter.body.data.items.some(
        (item: any) => item.id === privateNotification.id && item.read === false,
      ),
    ).toBe(true);
  });
});
