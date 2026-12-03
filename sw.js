// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v82';
const SHELL = ['./', 'index.html', 'styles.css?v=82', 'config.js?v=82', 'plans.js?v=82', 'calc.js?v=82', 'tabs.js?v=82', 'app.js?v=82', 'ui.js?v=82', 'mail.js?v=82', 'calendar.js?v=82', 'learn-data.js?v=82', 'learn.js?v=82', 'docs.js?v=82', 'school.js?v=82', 'prefs.js?v=82', 'extras.js?v=82', 'more.js?v=82', 'website.js?v=82', 'deck.js?v=82', 'overnight.js?v=82', 'biz.js?v=82', 'deck.css?v=82', 'trail.css?v=82', 'dusk.css?v=82', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
