const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '';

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

export async function subscribeToPush(
  registration: ServiceWorkerRegistration,
): Promise<PushSubscription | null> {
  if (!VAPID_PUBLIC_KEY) {
    console.warn('[push] VAPID public key not configured');
    return null;
  }

  try {
    const key = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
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
  const keys = subscription.getKey ? {
    p256dh: subscription.getKey('p256dh'),
    auth: subscription.getKey('auth'),
  } : { p256dh: null, auth: null };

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

export async function initPushNotifications(): Promise<{
  registration: ServiceWorkerRegistration | null;
  subscription: PushSubscription | null;
  permission: NotificationPermission;
}> {
  const supported = await isPushSupported();
  if (!supported) {
    return { registration: null, subscription: null, permission: 'denied' };
  }

  const permission = await requestNotificationPermission();
  if (permission !== 'granted') {
    console.log('[push] Notification permission not granted');
    return { registration: null, subscription: null, permission };
  }

  const registration = await registerServiceWorker();
  if (!registration) {
    return { registration: null, subscription: null, permission };
  }

  const existingSubscription = await getExistingSubscription(registration);
  if (existingSubscription) {
    console.log('[push] Existing push subscription found');
    return { registration, subscription: existingSubscription, permission };
  }

  const subscription = await subscribeToPush(registration);
  return { registration, subscription, permission };
}