// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v96';
const SHELL = ['./', 'index.html', 'styles.css?v=96', 'config.js?v=96', 'plans.js?v=96', 'calc.js?v=96', 'tabs.js?v=96', 'app.js?v=96', 'swipe.js?v=96', 'fx.js?v=96', 'ui.js?v=96', 'mail.js?v=96', 'calendar.js?v=96', 'learn-data.js?v=96', 'learn.js?v=96', 'docs.js?v=96', 'school.js?v=96', 'prefs.js?v=96', 'extras.js?v=96', 'more.js?v=96', 'website.js?v=96', 'deck.js?v=96', 'overnight.js?v=96', 'biz.js?v=96', 'deck.css?v=96', 'trail.css?v=96', 'dusk.css?v=96', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
