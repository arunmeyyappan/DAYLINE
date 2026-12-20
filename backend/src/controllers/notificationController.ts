import { getUser } from '../middleware/auth';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { sendPaginated, sendSuccess } from '../utils/response';

export const list = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const query = req.query as unknown as {
    page: number;
    limit: number;
    unreadOnly?: boolean;
  };
  const result = await listNotifications(
    user.id,
    query.page,
    query.limit,
    Boolean(query.unreadOnly),
  );
  sendPaginated(res, result.items, result.pagination, {
    unreadCount: result.unreadCount,
  });
});

export const markRead = asyncHandler(async (req, res) => {
  const user = getUser(req);
  const notification = await markNotificationRead(user.id, req.params.id);
  if (!notification) throw AppError.notFound('That notification was not found.');
  sendSuccess(res, { notification });
});

export const markAllRead = asyncHandler(async (req, res) => {
  const user = getUser(req);
  await markAllNotificationsRead(user.id);
  sendSuccess(res, { read: true });
});
