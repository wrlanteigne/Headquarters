// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v77';
const SHELL = ['./', 'index.html', 'styles.css?v=77', 'config.js?v=77', 'plans.js?v=77', 'calc.js?v=77', 'tabs.js?v=77', 'app.js?v=77', 'ui.js?v=77', 'mail.js?v=77', 'calendar.js?v=77', 'learn-data.js?v=77', 'learn.js?v=77', 'docs.js?v=77', 'school.js?v=77', 'prefs.js?v=77', 'extras.js?v=77', 'more.js?v=77', 'website.js?v=77', 'deck.js?v=77', 'overnight.js?v=77', 'biz.js?v=77', 'deck.css?v=77', 'trail.css?v=77', 'dusk.css?v=77', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
