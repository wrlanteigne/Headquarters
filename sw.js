// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v86';
const SHELL = ['./', 'index.html', 'styles.css?v=86', 'config.js?v=86', 'plans.js?v=86', 'calc.js?v=86', 'tabs.js?v=86', 'app.js?v=86', 'swipe.js?v=86', 'ui.js?v=86', 'mail.js?v=86', 'calendar.js?v=86', 'learn-data.js?v=86', 'learn.js?v=86', 'docs.js?v=86', 'school.js?v=86', 'prefs.js?v=86', 'extras.js?v=86', 'more.js?v=86', 'website.js?v=86', 'deck.js?v=86', 'overnight.js?v=86', 'biz.js?v=86', 'deck.css?v=86', 'trail.css?v=86', 'dusk.css?v=86', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
