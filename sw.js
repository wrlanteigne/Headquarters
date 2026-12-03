// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v58';
const SHELL = ['./', 'index.html', 'styles.css?v=58', 'config.js?v=58', 'plans.js?v=58', 'calc.js?v=58', 'tabs.js?v=58', 'app.js?v=58', 'ui.js?v=58', 'mail.js?v=58', 'calendar.js?v=58', 'learn-data.js?v=58', 'learn.js?v=58', 'docs.js?v=58', 'school.js?v=58', 'prefs.js?v=58', 'extras.js?v=58', 'more.js?v=58', 'website.js?v=58', 'deck.js?v=58', 'overnight.js?v=58', 'biz.js?v=58', 'deck.css?v=58', 'trail.css?v=58', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
