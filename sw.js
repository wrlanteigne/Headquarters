// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v80';
const SHELL = ['./', 'index.html', 'styles.css?v=80', 'config.js?v=80', 'plans.js?v=80', 'calc.js?v=80', 'tabs.js?v=80', 'app.js?v=80', 'ui.js?v=80', 'mail.js?v=80', 'calendar.js?v=80', 'learn-data.js?v=80', 'learn.js?v=80', 'docs.js?v=80', 'school.js?v=80', 'prefs.js?v=80', 'extras.js?v=80', 'more.js?v=80', 'website.js?v=80', 'deck.js?v=80', 'overnight.js?v=80', 'biz.js?v=80', 'deck.css?v=80', 'trail.css?v=80', 'dusk.css?v=80', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
