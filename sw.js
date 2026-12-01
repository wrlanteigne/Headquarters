// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v46';
const SHELL = ['./', 'index.html', 'styles.css?v=46', 'config.js?v=46', 'plans.js?v=46', 'calc.js?v=46', 'tabs.js?v=46', 'app.js?v=46', 'ui.js?v=46', 'mail.js?v=46', 'calendar.js?v=46', 'learn-data.js?v=46', 'learn.js?v=46', 'docs.js?v=46', 'school.js?v=46', 'prefs.js?v=46', 'extras.js?v=46', 'more.js?v=46', 'website.js?v=46', 'deck.js?v=46', 'overnight.js?v=46', 'biz.js?v=46', 'deck.css?v=46', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
