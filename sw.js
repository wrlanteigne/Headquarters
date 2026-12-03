// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v59';
const SHELL = ['./', 'index.html', 'styles.css?v=59', 'config.js?v=59', 'plans.js?v=59', 'calc.js?v=59', 'tabs.js?v=59', 'app.js?v=59', 'ui.js?v=59', 'mail.js?v=59', 'calendar.js?v=59', 'learn-data.js?v=59', 'learn.js?v=59', 'docs.js?v=59', 'school.js?v=59', 'prefs.js?v=59', 'extras.js?v=59', 'more.js?v=59', 'website.js?v=59', 'deck.js?v=59', 'overnight.js?v=59', 'biz.js?v=59', 'deck.css?v=59', 'trail.css?v=59', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
