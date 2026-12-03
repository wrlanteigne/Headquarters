// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v64';
const SHELL = ['./', 'index.html', 'styles.css?v=64', 'config.js?v=64', 'plans.js?v=64', 'calc.js?v=64', 'tabs.js?v=64', 'app.js?v=64', 'ui.js?v=64', 'mail.js?v=64', 'calendar.js?v=64', 'learn-data.js?v=64', 'learn.js?v=64', 'docs.js?v=64', 'school.js?v=64', 'prefs.js?v=64', 'extras.js?v=64', 'more.js?v=64', 'website.js?v=64', 'deck.js?v=64', 'overnight.js?v=64', 'biz.js?v=64', 'deck.css?v=64', 'trail.css?v=64', 'dusk.css?v=64', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
