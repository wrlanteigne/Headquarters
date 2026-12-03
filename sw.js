// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v69';
const SHELL = ['./', 'index.html', 'styles.css?v=69', 'config.js?v=69', 'plans.js?v=69', 'calc.js?v=69', 'tabs.js?v=69', 'app.js?v=69', 'ui.js?v=69', 'mail.js?v=69', 'calendar.js?v=69', 'learn-data.js?v=69', 'learn.js?v=69', 'docs.js?v=69', 'school.js?v=69', 'prefs.js?v=69', 'extras.js?v=69', 'more.js?v=69', 'website.js?v=69', 'deck.js?v=69', 'overnight.js?v=69', 'biz.js?v=69', 'deck.css?v=69', 'trail.css?v=69', 'dusk.css?v=69', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
