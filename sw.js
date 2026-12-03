// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v74';
const SHELL = ['./', 'index.html', 'styles.css?v=74', 'config.js?v=74', 'plans.js?v=74', 'calc.js?v=74', 'tabs.js?v=74', 'app.js?v=74', 'ui.js?v=74', 'mail.js?v=74', 'calendar.js?v=74', 'learn-data.js?v=74', 'learn.js?v=74', 'docs.js?v=74', 'school.js?v=74', 'prefs.js?v=74', 'extras.js?v=74', 'more.js?v=74', 'website.js?v=74', 'deck.js?v=74', 'overnight.js?v=74', 'biz.js?v=74', 'deck.css?v=74', 'trail.css?v=74', 'dusk.css?v=74', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
