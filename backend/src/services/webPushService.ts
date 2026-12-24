import webpush = require('web-push');
import type { PushSubscription as WebPushSubscription } from 'web-push';
import type { Types } from 'mongoose';
import {
  PushSubscription,
  type IPushSubscription,
} from '../models';
import { env } from '../config/env';

const VAPID_SUBJECT = `mailto:${env.vapidEmail ?? 'admin@dayline.app'}`;

let vapidKeys: { publicKey: string; privateKey: string } | null = null;

export function getVapidKeys(): { publicKey: string; privateKey: string } {
  if (vapidKeys) return vapidKeys;

  // Use web-push's built-in key generation which handles formatting correctly
  vapidKeys = webpush.generateVAPIDKeys();

  return vapidKeys;
}

export function initWebPush() {
  const keys = getVapidKeys();
  webpush.setVapidDetails(VAPID_SUBJECT, keys.publicKey, keys.privateKey);
}

export async function savePushSubscription(
  userId: Types.ObjectId | string,
  subscription: WebPushSubscription,
) {
  const { endpoint, keys } = subscription;
  if (!keys?.p256dh || !keys?.auth) {
    throw new Error('Invalid push subscription: missing p256dh or auth');
  }

  const p256dh = Buffer.from(keys.p256dh, 'base64').toString('base64url');
  const auth = Buffer.from(keys.auth, 'base64').toString('base64url');

  const existing = await PushSubscription.findOne({ userId, endpoint });
  if (existing) {
    existing.p256dh = p256dh;
    existing.auth = auth;
    return existing.save();
  }

  return PushSubscription.create({ userId, endpoint, p256dh, auth });
}

export async function deletePushSubscription(userId: Types.ObjectId | string, endpoint: string) {
  return PushSubscription.deleteOne({ userId, endpoint });
}

export async function getUserPushSubscriptions(userId: Types.ObjectId | string): Promise<IPushSubscription[]> {
  return PushSubscription.find({ userId }).lean<IPushSubscription[]>();
}

export async function sendPushNotification(
  subscription: IPushSubscription,
  payload: { title: string; body: string; data?: Record<string, unknown> },
) {
  const pushSubscription: WebPushSubscription = {
    endpoint: subscription.endpoint,
    keys: {
      p256dh: Buffer.from(subscription.p256dh, 'base64url').toString('base64'),
      auth: Buffer.from(subscription.auth, 'base64url').toString('base64'),
    },
  };

  const pushPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    data: payload.data ?? {},
    icon: '/icon-192.png',
    badge: '/badge-72.png',
  });

  await webpush.sendNotification(pushSubscription, pushPayload);
}

export async function sendPushToUser(
  userId: Types.ObjectId | string,
  payload: { title: string; body: string; data?: Record<string, unknown> },
) {
  const subscriptions = await getUserPushSubscriptions(userId);
  const results = await Promise.allSettled(
    subscriptions.map((sub) => sendPushNotification(sub, payload)),
  );

  const failed = results.filter((r) => r.status === 'rejected');
  if (failed.length > 0) {
    console.warn(`[webpush] ${failed.length} push notifications failed for user ${userId}`);
    failed.forEach((r) => console.warn('[webpush] error:', (r as PromiseRejectedResult).reason));
  }

  return { sent: results.length - failed.length, failed: failed.length };
}