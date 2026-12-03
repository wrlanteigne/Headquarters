// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v89';
const SHELL = ['./', 'index.html', 'styles.css?v=89', 'config.js?v=89', 'plans.js?v=89', 'calc.js?v=89', 'tabs.js?v=89', 'app.js?v=89', 'swipe.js?v=89', 'ui.js?v=89', 'mail.js?v=89', 'calendar.js?v=89', 'learn-data.js?v=89', 'learn.js?v=89', 'docs.js?v=89', 'school.js?v=89', 'prefs.js?v=89', 'extras.js?v=89', 'more.js?v=89', 'website.js?v=89', 'deck.js?v=89', 'overnight.js?v=89', 'biz.js?v=89', 'deck.css?v=89', 'trail.css?v=89', 'dusk.css?v=89', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
