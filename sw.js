// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v53';
const SHELL = ['./', 'index.html', 'styles.css?v=53', 'config.js?v=53', 'plans.js?v=53', 'calc.js?v=53', 'tabs.js?v=53', 'app.js?v=53', 'ui.js?v=53', 'mail.js?v=53', 'calendar.js?v=53', 'learn-data.js?v=53', 'learn.js?v=53', 'docs.js?v=53', 'school.js?v=53', 'prefs.js?v=53', 'extras.js?v=53', 'more.js?v=53', 'website.js?v=53', 'deck.js?v=53', 'overnight.js?v=53', 'biz.js?v=53', 'deck.css?v=53', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
