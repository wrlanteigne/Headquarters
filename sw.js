// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v66';
const SHELL = ['./', 'index.html', 'styles.css?v=66', 'config.js?v=66', 'plans.js?v=66', 'calc.js?v=66', 'tabs.js?v=66', 'app.js?v=66', 'ui.js?v=66', 'mail.js?v=66', 'calendar.js?v=66', 'learn-data.js?v=66', 'learn.js?v=66', 'docs.js?v=66', 'school.js?v=66', 'prefs.js?v=66', 'extras.js?v=66', 'more.js?v=66', 'website.js?v=66', 'deck.js?v=66', 'overnight.js?v=66', 'biz.js?v=66', 'deck.css?v=66', 'trail.css?v=66', 'dusk.css?v=66', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
