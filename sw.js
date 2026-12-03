// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v72';
const SHELL = ['./', 'index.html', 'styles.css?v=72', 'config.js?v=72', 'plans.js?v=72', 'calc.js?v=72', 'tabs.js?v=72', 'app.js?v=72', 'ui.js?v=72', 'mail.js?v=72', 'calendar.js?v=72', 'learn-data.js?v=72', 'learn.js?v=72', 'docs.js?v=72', 'school.js?v=72', 'prefs.js?v=72', 'extras.js?v=72', 'more.js?v=72', 'website.js?v=72', 'deck.js?v=72', 'overnight.js?v=72', 'biz.js?v=72', 'deck.css?v=72', 'trail.css?v=72', 'dusk.css?v=72', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
