// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v32';
const SHELL = ['./', 'index.html', 'styles.css?v=32', 'config.js?v=32', 'plans.js?v=32', 'calc.js?v=32', 'tabs.js?v=32', 'app.js?v=32', 'ui.js?v=32', 'mail.js?v=32', 'calendar.js?v=32', 'learn-data.js?v=32', 'learn.js?v=32', 'docs.js?v=32', 'school.js?v=32', 'prefs.js?v=32', 'extras.js?v=32', 'more.js?v=32', 'website.js?v=32', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
