// DAYLINE Service Worker
// Provides offline support, static asset caching and push notification handling

const CACHE_NAME = 'dayline-v2';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/logo.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/badge-72.png',
];

function isCacheable(response) {
  return Boolean(response) && response.ok && response.type === 'basic';
}

async function putInCache(request, response) {
  if (!isCacheable(response)) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response);
  } catch (error) {
    console.warn('[SW] Failed to cache response:', error);
  }
}

// Install event - pre-cache the app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

// Activate event - clean up old caches and take control of open pages
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// SPA navigations: network first so deployments are picked up immediately,
// with the cached app shell as an offline fallback.
async function handleNavigation(request) {
  try {
    const response = await fetch(request);
    if (isCacheable(response)) {
      // Every client-side route serves the same app shell; store it under the
      // canonical /index.html key used for offline fallbacks.
      const copy = response.clone();
      putInCache('/index.html', copy);
    }
    return response;
  } catch {
    const cached = (await caches.match('/index.html')) || (await caches.match('/'));
    if (cached) return cached;
    return new Response('Offline', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

// Hashed build assets are immutable, so serve them cache-first.
async function handleAsset(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (isCacheable(response)) {
      putInCache(request, response.clone());
    }
    return response;
  } catch {
    return new Response('Offline', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

// Other same-origin static files (icons, manifest, etc.): serve quickly from
// cache while refreshing it in the background.
async function handleStaleWhileRevalidate(request) {
  const cached = await caches.match(request);
  const network = fetch(request)
    .then((response) => {
      if (isCacheable(response)) {
        putInCache(request, response.clone());
      }
      return response;
    });

  if (cached) {
    network.catch(() => undefined);
    return cached;
  }

  try {
    return await network;
  } catch {
    return new Response('Offline', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

// Fetch event - route requests to the appropriate caching strategy
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only GET requests from this origin are handled.
  if (request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;

  // API traffic is always live; never cache authenticated responses.
  if (url.pathname.startsWith('/api/')) return;

  // The service worker itself should always be fetched from the network so
  // browsers can detect updates.
  if (url.pathname === '/sw.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(handleAsset(request));
    return;
  }

  event.respondWith(handleStaleWhileRevalidate(request));
});

// Push notification event
self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    const text = event.data.text();
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { title: 'DAYLINE', body: text };
    }
  }
  if (!payload || typeof payload !== 'object') {
    payload = { title: 'DAYLINE', body: String(payload ?? '') };
  }

  const data = payload.data && typeof payload.data === 'object' ? payload.data : {};
  const title = typeof payload.title === 'string' ? payload.title : 'DAYLINE';
  const options = {
    body: typeof payload.body === 'string' ? payload.body : '',
    icon: '/icon-192.png',
    badge: '/badge-72.png',
    data,
    actions: [
      { action: 'open', title: 'Open' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
    requireInteraction: true,
    tag: typeof data.kind === 'string' ? data.kind : 'dayline-notification',
    renotify: true,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

function buildNotificationUrl(data) {
  if (data && typeof data === 'object') {
    if (data.kind === 'task' && data.refId) {
      return `/tasks?task=${encodeURIComponent(String(data.refId))}`;
    }
    if (data.kind === 'event' && data.refId) {
      return `/calendar?event=${encodeURIComponent(String(data.refId))}`;
    }
    if (data.kind === 'focus') {
      return '/focus';
    }
  }
  return '/';
}

// Notification click event
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const action = event.action;
  if (action === 'dismiss') return;

  const data = event.notification.data || {};
  const targetUrl = buildNotificationUrl(data);

  event.waitUntil(
    clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // If app is already open, focus it and let the page navigate in-app.
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            if ('postMessage' in client) {
              client.postMessage({
                type: 'NOTIFICATION_CLICK',
                data,
                action,
                url: targetUrl,
              });
            }
            return client.focus();
          }
        }

        // Otherwise open a new window directly on the relevant view.
        return clients.openWindow(targetUrl);
      }),
  );
});

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-reminders') {
    event.waitUntil(syncReminders());
  }
});

async function syncReminders() {
  // Placeholder for future offline reminder queuing.
  console.log('[SW] Background sync triggered');
}
