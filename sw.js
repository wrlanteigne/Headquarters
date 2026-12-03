// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v79';
const SHELL = ['./', 'index.html', 'styles.css?v=79', 'config.js?v=79', 'plans.js?v=79', 'calc.js?v=79', 'tabs.js?v=79', 'app.js?v=79', 'ui.js?v=79', 'mail.js?v=79', 'calendar.js?v=79', 'learn-data.js?v=79', 'learn.js?v=79', 'docs.js?v=79', 'school.js?v=79', 'prefs.js?v=79', 'extras.js?v=79', 'more.js?v=79', 'website.js?v=79', 'deck.js?v=79', 'overnight.js?v=79', 'biz.js?v=79', 'deck.css?v=79', 'trail.css?v=79', 'dusk.css?v=79', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
