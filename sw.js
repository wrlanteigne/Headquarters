// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v94';
const SHELL = ['./', 'index.html', 'styles.css?v=94', 'config.js?v=94', 'plans.js?v=94', 'calc.js?v=94', 'tabs.js?v=94', 'app.js?v=94', 'swipe.js?v=94', 'fx.js?v=94', 'ui.js?v=94', 'mail.js?v=94', 'calendar.js?v=94', 'learn-data.js?v=94', 'learn.js?v=94', 'docs.js?v=94', 'school.js?v=94', 'prefs.js?v=94', 'extras.js?v=94', 'more.js?v=94', 'website.js?v=94', 'deck.js?v=94', 'overnight.js?v=94', 'biz.js?v=94', 'deck.css?v=94', 'trail.css?v=94', 'dusk.css?v=94', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
