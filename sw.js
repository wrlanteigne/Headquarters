// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v61';
const SHELL = ['./', 'index.html', 'styles.css?v=61', 'config.js?v=61', 'plans.js?v=61', 'calc.js?v=61', 'tabs.js?v=61', 'app.js?v=61', 'ui.js?v=61', 'mail.js?v=61', 'calendar.js?v=61', 'learn-data.js?v=61', 'learn.js?v=61', 'docs.js?v=61', 'school.js?v=61', 'prefs.js?v=61', 'extras.js?v=61', 'more.js?v=61', 'website.js?v=61', 'deck.js?v=61', 'overnight.js?v=61', 'biz.js?v=61', 'deck.css?v=61', 'trail.css?v=61', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
