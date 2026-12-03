// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v62';
const SHELL = ['./', 'index.html', 'styles.css?v=62', 'config.js?v=62', 'plans.js?v=62', 'calc.js?v=62', 'tabs.js?v=62', 'app.js?v=62', 'ui.js?v=62', 'mail.js?v=62', 'calendar.js?v=62', 'learn-data.js?v=62', 'learn.js?v=62', 'docs.js?v=62', 'school.js?v=62', 'prefs.js?v=62', 'extras.js?v=62', 'more.js?v=62', 'website.js?v=62', 'deck.js?v=62', 'overnight.js?v=62', 'biz.js?v=62', 'deck.css?v=62', 'trail.css?v=62', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
