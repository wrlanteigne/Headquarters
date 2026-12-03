// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v75';
const SHELL = ['./', 'index.html', 'styles.css?v=75', 'config.js?v=75', 'plans.js?v=75', 'calc.js?v=75', 'tabs.js?v=75', 'app.js?v=75', 'ui.js?v=75', 'mail.js?v=75', 'calendar.js?v=75', 'learn-data.js?v=75', 'learn.js?v=75', 'docs.js?v=75', 'school.js?v=75', 'prefs.js?v=75', 'extras.js?v=75', 'more.js?v=75', 'website.js?v=75', 'deck.js?v=75', 'overnight.js?v=75', 'biz.js?v=75', 'deck.css?v=75', 'trail.css?v=75', 'dusk.css?v=75', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
