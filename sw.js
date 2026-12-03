// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v81';
const SHELL = ['./', 'index.html', 'styles.css?v=81', 'config.js?v=81', 'plans.js?v=81', 'calc.js?v=81', 'tabs.js?v=81', 'app.js?v=81', 'ui.js?v=81', 'mail.js?v=81', 'calendar.js?v=81', 'learn-data.js?v=81', 'learn.js?v=81', 'docs.js?v=81', 'school.js?v=81', 'prefs.js?v=81', 'extras.js?v=81', 'more.js?v=81', 'website.js?v=81', 'deck.js?v=81', 'overnight.js?v=81', 'biz.js?v=81', 'deck.css?v=81', 'trail.css?v=81', 'dusk.css?v=81', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
