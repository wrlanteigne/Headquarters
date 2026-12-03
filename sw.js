// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v67';
const SHELL = ['./', 'index.html', 'styles.css?v=67', 'config.js?v=67', 'plans.js?v=67', 'calc.js?v=67', 'tabs.js?v=67', 'app.js?v=67', 'ui.js?v=67', 'mail.js?v=67', 'calendar.js?v=67', 'learn-data.js?v=67', 'learn.js?v=67', 'docs.js?v=67', 'school.js?v=67', 'prefs.js?v=67', 'extras.js?v=67', 'more.js?v=67', 'website.js?v=67', 'deck.js?v=67', 'overnight.js?v=67', 'biz.js?v=67', 'deck.css?v=67', 'trail.css?v=67', 'dusk.css?v=67', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
