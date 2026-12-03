// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v93';
const SHELL = ['./', 'index.html', 'styles.css?v=93', 'config.js?v=93', 'plans.js?v=93', 'calc.js?v=93', 'tabs.js?v=93', 'app.js?v=93', 'swipe.js?v=93', 'fx.js?v=93', 'ui.js?v=93', 'mail.js?v=93', 'calendar.js?v=93', 'learn-data.js?v=93', 'learn.js?v=93', 'docs.js?v=93', 'school.js?v=93', 'prefs.js?v=93', 'extras.js?v=93', 'more.js?v=93', 'website.js?v=93', 'deck.js?v=93', 'overnight.js?v=93', 'biz.js?v=93', 'deck.css?v=93', 'trail.css?v=93', 'dusk.css?v=93', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
