// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v54';
const SHELL = ['./', 'index.html', 'styles.css?v=54', 'config.js?v=54', 'plans.js?v=54', 'calc.js?v=54', 'tabs.js?v=54', 'app.js?v=54', 'ui.js?v=54', 'mail.js?v=54', 'calendar.js?v=54', 'learn-data.js?v=54', 'learn.js?v=54', 'docs.js?v=54', 'school.js?v=54', 'prefs.js?v=54', 'extras.js?v=54', 'more.js?v=54', 'website.js?v=54', 'deck.js?v=54', 'overnight.js?v=54', 'biz.js?v=54', 'deck.css?v=54', 'trail.css?v=54', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
