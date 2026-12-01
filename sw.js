// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v41';
const SHELL = ['./', 'index.html', 'styles.css?v=41', 'config.js?v=41', 'plans.js?v=41', 'calc.js?v=41', 'tabs.js?v=41', 'app.js?v=41', 'ui.js?v=41', 'mail.js?v=41', 'calendar.js?v=41', 'learn-data.js?v=41', 'learn.js?v=41', 'docs.js?v=41', 'school.js?v=41', 'prefs.js?v=41', 'extras.js?v=41', 'more.js?v=41', 'website.js?v=41', 'deck.js?v=41', 'overnight.js?v=41', 'biz.js?v=41', 'deck.css?v=41', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
