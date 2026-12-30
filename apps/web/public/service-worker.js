// BII LocalFinder service worker: alerts, a page for when there is no internet,
// and less data. Answers of the API are never kept here; the jobs that can be
// read without internet are saved by lib/offline-jobs.ts.
const SHELL = 'bii-shell-v4';
const STATIC = 'bii-static-v1';
// Pictures are not asked for again, so a changed picture needs a new number here.
const PHOTOS = 'bii-photos-v1';
const SETTINGS = 'bii-settings';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll([OFFLINE_URL, '/icon-192.png', '/badge-96.png'].map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  const wanted = [SHELL, STATIC, PHOTOS, SETTINGS];
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => !wanted.includes(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// ---------- Low data: lib/low-data.ts writes the choice, this file keeps to it ----------

let lowData;
function isLowData() {
  lowData ??= caches
    .open(SETTINGS)
    .then((cache) => cache.match('/low-data'))
    .then((saved) => (saved ? saved.text() : ''))
    .then((text) => text === '1')
    .catch(() => false);
  return lowData;
}
self.addEventListener('message', (event) => {
  if (event.data === 'low-data-changed') lowData = undefined;
});

/** The next smaller size that next.config allows. */
const SMALLER = { 480: '160', 800: '480', 1200: '480' };
/** Stands in for a picture that is only decoration. */
const PLAIN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#3A3C41"/></svg>';

async function picture(req, url) {
  const cache = await caches.open(PHOTOS);
  const kept = await cache.match(req);
  if (kept) return kept;

  let wanted = req;
  if (await isLowData()) {
    if (url.pathname.startsWith('/images/rooms/')) return new Response(PLAIN, { headers: { 'Content-Type': 'image/svg+xml' } });
    const smaller = SMALLER[url.searchParams.get('w')];
    if (smaller) {
      url.searchParams.set('w', smaller);
      // The picture service picks the lightest format from "accept".
      wanted = new Request(url.href, { headers: { accept: req.headers.get('accept') || '*/*' } });
      const keptSmall = await cache.match(wanted);
      if (keptSmall) return keptSmall;
    }
  }
  const res = await fetch(wanted);
  if (res.ok) void keep(cache, wanted, res.clone(), 150);
  return res;
}

async function file(req) {
  const cache = await caches.open(STATIC);
  const kept = await cache.match(req);
  if (kept) return kept;
  const res = await fetch(req);
  if (res.ok) void keep(cache, req, res.clone(), 200);
  return res;
}

/** The oldest ones go first, so an old phone does not fill up. */
async function keep(cache, req, res, most) {
  try {
    await cache.put(req, res);
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - most)).map((key) => cache.delete(key)));
  } catch {
    // No room left on the phone: it still works, only without a copy.
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error()));
  } else if (url.pathname.startsWith('/_next/static/')) {
    // The name of these files changes when they change.
    event.respondWith(file(req));
  } else if (url.pathname === '/_next/image' || url.pathname.startsWith('/images/')) {
    event.respondWith(picture(req, url));
  }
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
