// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v57';
const SHELL = ['./', 'index.html', 'styles.css?v=57', 'config.js?v=57', 'plans.js?v=57', 'calc.js?v=57', 'tabs.js?v=57', 'app.js?v=57', 'ui.js?v=57', 'mail.js?v=57', 'calendar.js?v=57', 'learn-data.js?v=57', 'learn.js?v=57', 'docs.js?v=57', 'school.js?v=57', 'prefs.js?v=57', 'extras.js?v=57', 'more.js?v=57', 'website.js?v=57', 'deck.js?v=57', 'overnight.js?v=57', 'biz.js?v=57', 'deck.css?v=57', 'trail.css?v=57', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
