import webpush = require('web-push');
import type { PushSubscription as WebPushSubscription } from 'web-push';
import type { Types } from 'mongoose';
import {
  PushSubscription,
  type IPushSubscription,
} from '../models';
import { env } from '../config/env';

function buildVapidSubject(): string {
  const contact = (env.vapidEmail ?? 'admin@dayline.app').trim();
  if (/^(?:mailto:|https?:\/\/)/i.test(contact)) return contact;
  return `mailto:${contact}`;
}

const VAPID_SUBJECT = buildVapidSubject();

let ephemeralKeys: { publicKey: string; privateKey: string } | null = null;
let warnedEphemeralKeys = false;

export function getVapidKeys(): { publicKey: string; privateKey: string } {
  if (env.vapid.configured && env.vapid.publicKey && env.vapid.privateKey) {
    return { publicKey: env.vapid.publicKey, privateKey: env.vapid.privateKey };
  }

  if (!ephemeralKeys) {
    // Use web-push's built-in key generation which handles formatting correctly.
    // These keys live only in memory, so existing push subscriptions become
    // invalid after a restart. Production deployments should configure the
    // persistent VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY pair instead.
    ephemeralKeys = webpush.generateVAPIDKeys();
  }

  if (!warnedEphemeralKeys) {
    warnedEphemeralKeys = true;
    if (env.isProduction) {
      console.warn(
        '[webpush] VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY are not configured; ' +
          'using temporary keys that change on every restart. Push subscriptions will need to be renewed.',
      );
    }
  }

  return ephemeralKeys;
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

  const failures = results.flatMap((result, index) =>
    result.status === 'rejected' ? [{ subscription: subscriptions[index], reason: result.reason }] : [],
  );
  if (failures.length > 0) {
    console.warn(`[webpush] ${failures.length} push notifications failed for user ${userId}`);
    await Promise.all(
      failures.map(async ({ subscription, reason }) => {
        console.warn('[webpush] error:', reason);
        const statusCode = (reason as { statusCode?: number } | undefined)?.statusCode;
        // The browser has permanently removed this subscription; clean it up
        // so future sends do not keep failing against a dead endpoint.
        if (statusCode === 404 || statusCode === 410) {
          await deletePushSubscription(userId, subscription.endpoint);
        }
      }),
    );
  }

  return { sent: results.length - failures.length, failed: failures.length };
}