// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v85';
const SHELL = ['./', 'index.html', 'styles.css?v=85', 'config.js?v=85', 'plans.js?v=85', 'calc.js?v=85', 'tabs.js?v=85', 'app.js?v=85', 'swipe.js?v=85', 'ui.js?v=85', 'mail.js?v=85', 'calendar.js?v=85', 'learn-data.js?v=85', 'learn.js?v=85', 'docs.js?v=85', 'school.js?v=85', 'prefs.js?v=85', 'extras.js?v=85', 'more.js?v=85', 'website.js?v=85', 'deck.js?v=85', 'overnight.js?v=85', 'biz.js?v=85', 'deck.css?v=85', 'trail.css?v=85', 'dusk.css?v=85', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
