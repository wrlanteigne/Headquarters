// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v60';
const SHELL = ['./', 'index.html', 'styles.css?v=60', 'config.js?v=60', 'plans.js?v=60', 'calc.js?v=60', 'tabs.js?v=60', 'app.js?v=60', 'ui.js?v=60', 'mail.js?v=60', 'calendar.js?v=60', 'learn-data.js?v=60', 'learn.js?v=60', 'docs.js?v=60', 'school.js?v=60', 'prefs.js?v=60', 'extras.js?v=60', 'more.js?v=60', 'website.js?v=60', 'deck.js?v=60', 'overnight.js?v=60', 'biz.js?v=60', 'deck.css?v=60', 'trail.css?v=60', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
