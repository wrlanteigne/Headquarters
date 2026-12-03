// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v95';
const SHELL = ['./', 'index.html', 'styles.css?v=95', 'config.js?v=95', 'plans.js?v=95', 'calc.js?v=95', 'tabs.js?v=95', 'app.js?v=95', 'swipe.js?v=95', 'fx.js?v=95', 'ui.js?v=95', 'mail.js?v=95', 'calendar.js?v=95', 'learn-data.js?v=95', 'learn.js?v=95', 'docs.js?v=95', 'school.js?v=95', 'prefs.js?v=95', 'extras.js?v=95', 'more.js?v=95', 'website.js?v=95', 'deck.js?v=95', 'overnight.js?v=95', 'biz.js?v=95', 'deck.css?v=95', 'trail.css?v=95', 'dusk.css?v=95', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
