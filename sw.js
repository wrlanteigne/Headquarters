// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v70';
const SHELL = ['./', 'index.html', 'styles.css?v=70', 'config.js?v=70', 'plans.js?v=70', 'calc.js?v=70', 'tabs.js?v=70', 'app.js?v=70', 'ui.js?v=70', 'mail.js?v=70', 'calendar.js?v=70', 'learn-data.js?v=70', 'learn.js?v=70', 'docs.js?v=70', 'school.js?v=70', 'prefs.js?v=70', 'extras.js?v=70', 'more.js?v=70', 'website.js?v=70', 'deck.js?v=70', 'overnight.js?v=70', 'biz.js?v=70', 'deck.css?v=70', 'trail.css?v=70', 'dusk.css?v=70', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
