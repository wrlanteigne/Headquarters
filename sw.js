// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v47';
const SHELL = ['./', 'index.html', 'styles.css?v=47', 'config.js?v=47', 'plans.js?v=47', 'calc.js?v=47', 'tabs.js?v=47', 'app.js?v=47', 'ui.js?v=47', 'mail.js?v=47', 'calendar.js?v=47', 'learn-data.js?v=47', 'learn.js?v=47', 'docs.js?v=47', 'school.js?v=47', 'prefs.js?v=47', 'extras.js?v=47', 'more.js?v=47', 'website.js?v=47', 'deck.js?v=47', 'overnight.js?v=47', 'biz.js?v=47', 'deck.css?v=47', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
