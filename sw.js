// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v71';
const SHELL = ['./', 'index.html', 'styles.css?v=71', 'config.js?v=71', 'plans.js?v=71', 'calc.js?v=71', 'tabs.js?v=71', 'app.js?v=71', 'ui.js?v=71', 'mail.js?v=71', 'calendar.js?v=71', 'learn-data.js?v=71', 'learn.js?v=71', 'docs.js?v=71', 'school.js?v=71', 'prefs.js?v=71', 'extras.js?v=71', 'more.js?v=71', 'website.js?v=71', 'deck.js?v=71', 'overnight.js?v=71', 'biz.js?v=71', 'deck.css?v=71', 'trail.css?v=71', 'dusk.css?v=71', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
