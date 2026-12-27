// BII LocalFinder PWA service worker.
// Preserves the existing push handlers and adds conservative offline support:
// navigations are network-first with an offline page fallback, static assets
// are stale-while-revalidate. API/auth/AI responses are never cached.
const CACHE = 'bii-pwa-v3';
const OFFLINE_URL = '/offline';
const PRECACHE = [OFFLINE_URL, '/icon.svg', '/icon-192.png', '/icon-512.png', '/badge-96.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }

  const staticAsset =
    url.pathname.startsWith('/_next/static/') ||
    /\.(?:js|css|png|svg|jpg|jpeg|webp|woff2?|ico)$/.test(url.pathname);
  if (!staticAsset) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            void caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let message = {};
  try {
    message = event.data.json();
  } catch {
    message = { title: event.data.text() };
  }
  const data = message.data || {};
  const actions = Array.isArray(message.actions) ? message.actions.slice(0, 2) : [];
  const show = self.registration.showNotification(message.title || 'BII LocalFinder', {
    body: message.body,
    icon: message.icon || '/icon-192.png',
    // One colour on a clear ground: Android paints it in the status bar.
    badge: '/badge-96.png',
    ...(message.image ? { image: message.image } : {}),
    ...(message.tag ? { tag: message.tag, renotify: true } : {}),
    ...(message.urgent ? { vibrate: [120, 60, 120] } : {}),
    timestamp: Date.now(),
    actions: actions.map(({ id, label }) => ({ action: id, title: label })),
    data: { ...data, links: Object.fromEntries(actions.map(({ id, href }) => [id, href])) },
  });
  const count = Number(message.unread);
  const badge = count > 0 && self.navigator.setAppBadge ? self.navigator.setAppBadge(count).catch(() => undefined) : undefined;
  event.waitUntil(Promise.all([show, badge]));
});

/** Only pages of this website open from a message. */
function ownPage(value) {
  try {
    const url = new URL(value, self.location.origin);
    // The address in a message may differ in "www." or in a preview.
    return url.pathname + url.search + url.hash;
  } catch {
    return '/notifications';
  }
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const target = ownPage((event.action && data.links && data.links[event.action]) || data.url || '/notifications');
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      const open = windows.find((client) => client.url.startsWith(self.location.origin));
      if (open) {
        // A page this worker does not control yet cannot be sent elsewhere.
        const moved = await open.navigate(target).catch(() => null);
        if (moved) return moved.focus();
      }
      return self.clients.openWindow(target);
    }),
  );
});
