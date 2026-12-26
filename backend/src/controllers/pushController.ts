import type { Request, Response } from 'express';
import { getVapidKeys, savePushSubscription, deletePushSubscription, getUserPushSubscriptions, sendPushToUser } from '../services/webPushService';
import { getUser } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import { AppError } from '../utils/AppError';

export const getVapidKey = asyncHandler(async (_req: Request, res: Response) => {
  const { publicKey } = getVapidKeys();
  sendSuccess(res, { publicKey });
});

export const subscribePush = asyncHandler(async (req: Request, res: Response) => {
  const user = getUser(req);
  const { subscription } = req.body as { subscription: { endpoint: string; keys: { p256dh: string; auth: string } } };

  if (!subscription?.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
    throw AppError.badRequest('Invalid push subscription');
  }

  await savePushSubscription(user.id, subscription);
  sendSuccess(res, { success: true });
});

export const unsubscribePush = asyncHandler(async (req: Request, res: Response) => {
  const user = getUser(req);
  const { endpoint } = req.params;

  if (!endpoint) {
    throw AppError.badRequest('Missing endpoint');
  }

  // Express has already URL-decoded the route parameter; decoding it again
  // would corrupt endpoints that contain literal percent escapes.
  await deletePushSubscription(user.id, endpoint);
  sendSuccess(res, { success: true });
});

export const listPushSubscriptions = asyncHandler(async (req: Request, res: Response) => {
  const user = getUser(req);
  const subscriptions = await getUserPushSubscriptions(user.id);
  sendSuccess(res, { subscriptions });
});

export const testPush = asyncHandler(async (req: Request, res: Response) => {
  const user = getUser(req);
  const { title, body } = req.body as { title?: string; body?: string };

  const result = await sendPushToUser(user.id, {
    title: title ?? 'DAYLINE Test',
    body: body ?? 'This is a test push notification',
    data: { test: true },
  });

  sendSuccess(res, result);
});