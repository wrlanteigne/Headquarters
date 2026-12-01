// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v43';
const SHELL = ['./', 'index.html', 'styles.css?v=43', 'config.js?v=43', 'plans.js?v=43', 'calc.js?v=43', 'tabs.js?v=43', 'app.js?v=43', 'ui.js?v=43', 'mail.js?v=43', 'calendar.js?v=43', 'learn-data.js?v=43', 'learn.js?v=43', 'docs.js?v=43', 'school.js?v=43', 'prefs.js?v=43', 'extras.js?v=43', 'more.js?v=43', 'website.js?v=43', 'deck.js?v=43', 'overnight.js?v=43', 'biz.js?v=43', 'deck.css?v=43', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
