// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v45';
const SHELL = ['./', 'index.html', 'styles.css?v=45', 'config.js?v=45', 'plans.js?v=45', 'calc.js?v=45', 'tabs.js?v=45', 'app.js?v=45', 'ui.js?v=45', 'mail.js?v=45', 'calendar.js?v=45', 'learn-data.js?v=45', 'learn.js?v=45', 'docs.js?v=45', 'school.js?v=45', 'prefs.js?v=45', 'extras.js?v=45', 'more.js?v=45', 'website.js?v=45', 'deck.js?v=45', 'overnight.js?v=45', 'biz.js?v=45', 'deck.css?v=45', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
