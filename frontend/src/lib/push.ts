import { getVapidPublicKey, subscribePush, unsubscribePush } from './api';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from(rawData, (char) => char.charCodeAt(0));
}

export async function isPushSupported(): Promise<boolean> {
  return 'serviceWorker' in navigator && 'PushManager' in window;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) {
    console.warn('[push] Service Worker not supported');
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
    });
    console.log('[push] Service Worker registered:', registration.scope);
    return registration;
  } catch (error) {
    console.error('[push] Service Worker registration failed:', error);
    return null;
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) {
    return 'denied';
  }
  return Notification.requestPermission();
}

/**
 * Resolves the VAPID public key from the signed-in API at runtime so the key
 * stays in sync with the server's persistent key pair (instead of being baked
 * into the bundle at build time).
 */
async function resolveVapidPublicKey(): Promise<string> {
  try {
    const key = await getVapidPublicKey();
    if (key) return key;
  } catch (error) {
    console.warn('[push] Could not fetch VAPID public key from API:', error);
  }
  return ((import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? '').trim();
}

export async function subscribeToPush(
  registration: ServiceWorkerRegistration,
): Promise<PushSubscription | null> {
  if (!(await isPushSupported())) {
    console.warn('[push] Web Push is not supported in this browser');
    return null;
  }

  const vapidPublicKey = await resolveVapidPublicKey();
  if (!vapidPublicKey) {
    console.warn('[push] VAPID public key not configured');
    return null;
  }

  try {
    const key = urlBase64ToUint8Array(vapidPublicKey);
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key.buffer as ArrayBuffer,
    });
    console.log('[push] Push subscription created');
    return subscription;
  } catch (error) {
    console.error('[push] Push subscription failed:', error);
    return null;
  }
}

export async function unsubscribeFromPush(
  registration: ServiceWorkerRegistration,
): Promise<boolean> {
  try {
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
      console.log('[push] Push unsubscribed');
      return true;
    }
    return false;
  } catch (error) {
    console.error('[push] Push unsubscription failed:', error);
    return false;
  }
}

export function pushSubscriptionToPlainObject(subscription: PushSubscription): {
  endpoint: string;
  keys: { p256dh: string; auth: string };
} {
  const keys = subscription.getKey
    ? {
        p256dh: subscription.getKey('p256dh'),
        auth: subscription.getKey('auth'),
      }
    : { p256dh: null, auth: null };

  return {
    endpoint: subscription.endpoint,
    keys: {
      p256dh: keys.p256dh ? btoa(String.fromCharCode(...new Uint8Array(keys.p256dh))) : '',
      auth: keys.auth ? btoa(String.fromCharCode(...new Uint8Array(keys.auth))) : '',
    },
  };
}

export async function getExistingSubscription(
  registration: ServiceWorkerRegistration,
): Promise<PushSubscription | null> {
  return registration.pushManager.getSubscription();
}

/**
 * Creates (or reuses) the browser push subscription and registers it with the
 * API for the signed-in user. Called only from an explicit user action
 * (enabling browser notifications in Settings).
 */
export async function ensurePushSubscription(): Promise<PushSubscription | null> {
  if (!(await isPushSupported())) return null;

  const registration = await registerServiceWorker();
  if (!registration) return null;

  try {
    await navigator.serviceWorker.ready;
  } catch {
    // The registration still works without waiting for activation.
  }

  let subscription = await getExistingSubscription(registration);
  if (!subscription) {
    subscription = await subscribeToPush(registration);
  }
  if (!subscription) return null;

  try {
    await subscribePush(pushSubscriptionToPlainObject(subscription));
  } catch (error) {
    console.error('[push] Failed to save push subscription on the server:', error);
  }
  return subscription;
}

/**
 * Removes the browser push subscription and deletes it from the API. Called
 * when the user disables browser notifications in Settings.
 */
export async function removePushSubscription(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.getRegistration('/');
    if (!registration) return;
    const subscription = await getExistingSubscription(registration);
    if (!subscription) return;

    try {
      await unsubscribePush(subscription.endpoint);
    } catch (error) {
      console.warn('[push] Failed to remove push subscription from the server:', error);
    }
    await subscription.unsubscribe();
    console.log('[push] Push subscription removed');
  } catch (error) {
    console.error('[push] Push unsubscription failed:', error);
  }
}
