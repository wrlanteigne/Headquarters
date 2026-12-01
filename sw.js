// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v40';
const SHELL = ['./', 'index.html', 'styles.css?v=40', 'config.js?v=40', 'plans.js?v=40', 'calc.js?v=40', 'tabs.js?v=40', 'app.js?v=40', 'ui.js?v=40', 'mail.js?v=40', 'calendar.js?v=40', 'learn-data.js?v=40', 'learn.js?v=40', 'docs.js?v=40', 'school.js?v=40', 'prefs.js?v=40', 'extras.js?v=40', 'more.js?v=40', 'website.js?v=40', 'deck.js?v=40', 'overnight.js?v=40', 'biz.js?v=40', 'deck.css?v=40', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
