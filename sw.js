// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v52';
const SHELL = ['./', 'index.html', 'styles.css?v=52', 'config.js?v=52', 'plans.js?v=52', 'calc.js?v=52', 'tabs.js?v=52', 'app.js?v=52', 'ui.js?v=52', 'mail.js?v=52', 'calendar.js?v=52', 'learn-data.js?v=52', 'learn.js?v=52', 'docs.js?v=52', 'school.js?v=52', 'prefs.js?v=52', 'extras.js?v=52', 'more.js?v=52', 'website.js?v=52', 'deck.js?v=52', 'overnight.js?v=52', 'biz.js?v=52', 'deck.css?v=52', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
