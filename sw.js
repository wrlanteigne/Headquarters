// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v98';
const SHELL = ['./', 'index.html', 'styles.css?v=98', 'config.js?v=98', 'plans.js?v=98', 'calc.js?v=98', 'tabs.js?v=98', 'app.js?v=98', 'swipe.js?v=98', 'fx.js?v=98', 'bottomnav.js?v=98', 'ui.js?v=98', 'mail.js?v=98', 'calendar.js?v=98', 'learn-data.js?v=98', 'learn.js?v=98', 'docs.js?v=98', 'school.js?v=98', 'prefs.js?v=98', 'extras.js?v=98', 'more.js?v=98', 'website.js?v=98', 'deck.js?v=98', 'overnight.js?v=98', 'biz.js?v=98', 'deck.css?v=98', 'trail.css?v=98', 'dusk.css?v=98', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
