// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v88';
const SHELL = ['./', 'index.html', 'styles.css?v=88', 'config.js?v=88', 'plans.js?v=88', 'calc.js?v=88', 'tabs.js?v=88', 'app.js?v=88', 'swipe.js?v=88', 'ui.js?v=88', 'mail.js?v=88', 'calendar.js?v=88', 'learn-data.js?v=88', 'learn.js?v=88', 'docs.js?v=88', 'school.js?v=88', 'prefs.js?v=88', 'extras.js?v=88', 'more.js?v=88', 'website.js?v=88', 'deck.js?v=88', 'overnight.js?v=88', 'biz.js?v=88', 'deck.css?v=88', 'trail.css?v=88', 'dusk.css?v=88', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
