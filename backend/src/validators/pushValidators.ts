import { z } from 'zod';

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

export const subscribePushSchema = z.object({
  body: z.object({
    subscription: pushSubscriptionSchema,
  }),
});

export const testPushSchema = z.object({
  body: z.object({
    title: z.string().max(100).optional(),
    body: z.string().max(200).optional(),
  }).optional(),
});