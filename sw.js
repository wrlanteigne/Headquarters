// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v84';
const SHELL = ['./', 'index.html', 'styles.css?v=84', 'config.js?v=84', 'plans.js?v=84', 'calc.js?v=84', 'tabs.js?v=84', 'app.js?v=84', 'swipe.js?v=84', 'ui.js?v=84', 'mail.js?v=84', 'calendar.js?v=84', 'learn-data.js?v=84', 'learn.js?v=84', 'docs.js?v=84', 'school.js?v=84', 'prefs.js?v=84', 'extras.js?v=84', 'more.js?v=84', 'website.js?v=84', 'deck.js?v=84', 'overnight.js?v=84', 'biz.js?v=84', 'deck.css?v=84', 'trail.css?v=84', 'dusk.css?v=84', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
