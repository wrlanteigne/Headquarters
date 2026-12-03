// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v99';
const SHELL = ['./', 'index.html', 'styles.css?v=99', 'config.js?v=99', 'plans.js?v=99', 'calc.js?v=99', 'tabs.js?v=99', 'app.js?v=99', 'swipe.js?v=99', 'fx.js?v=99', 'bottomnav.js?v=99', 'ui.js?v=99', 'mail.js?v=99', 'calendar.js?v=99', 'learn-data.js?v=99', 'learn.js?v=99', 'docs.js?v=99', 'school.js?v=99', 'prefs.js?v=99', 'extras.js?v=99', 'more.js?v=99', 'website.js?v=99', 'deck.js?v=99', 'overnight.js?v=99', 'biz.js?v=99', 'deck.css?v=99', 'trail.css?v=99', 'dusk.css?v=99', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
