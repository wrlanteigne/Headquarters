// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v78';
const SHELL = ['./', 'index.html', 'styles.css?v=78', 'config.js?v=78', 'plans.js?v=78', 'calc.js?v=78', 'tabs.js?v=78', 'app.js?v=78', 'ui.js?v=78', 'mail.js?v=78', 'calendar.js?v=78', 'learn-data.js?v=78', 'learn.js?v=78', 'docs.js?v=78', 'school.js?v=78', 'prefs.js?v=78', 'extras.js?v=78', 'more.js?v=78', 'website.js?v=78', 'deck.js?v=78', 'overnight.js?v=78', 'biz.js?v=78', 'deck.css?v=78', 'trail.css?v=78', 'dusk.css?v=78', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
