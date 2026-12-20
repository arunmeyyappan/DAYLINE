import type { Types } from 'mongoose';
import { Notification } from '../models';
import { buildPagination } from '../utils/response';

export interface NotificationInput {
  type?: 'system' | 'focus' | 'task' | 'event';
  title: string;
  body?: string;
  link?: string;
}

export async function createNotification(
  userId: Types.ObjectId | string,
  input: NotificationInput,
) {
  return Notification.create({
    userId,
    type: input.type ?? 'system',
    title: input.title,
    body: input.body ?? '',
    link: input.link ?? '',
  });
}

export async function listNotifications(
  userId: string,
  page: number,
  limit: number,
  unreadOnly = false,
) {
  const filter: Record<string, unknown> = { userId };
  if (unreadOnly) filter.read = false;

  const [items, total, unread] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId, read: false }),
  ]);

  return {
    items,
    pagination: buildPagination(page, limit, total),
    unreadCount: unread,
  };
}

export async function markNotificationRead(userId: string, id: string) {
  return Notification.findOneAndUpdate(
    { _id: id, userId },
    { $set: { read: true } },
    { new: true },
  );
}

export async function markAllNotificationsRead(userId: string) {
  await Notification.updateMany({ userId, read: false }, { $set: { read: true } });
}

export async function unreadNotificationCount(userId: string) {
  return Notification.countDocuments({ userId, read: false });
}
