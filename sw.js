// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v97';
const SHELL = ['./', 'index.html', 'styles.css?v=97', 'config.js?v=97', 'plans.js?v=97', 'calc.js?v=97', 'tabs.js?v=97', 'app.js?v=97', 'swipe.js?v=97', 'fx.js?v=97', 'bottomnav.js?v=97', 'ui.js?v=97', 'mail.js?v=97', 'calendar.js?v=97', 'learn-data.js?v=97', 'learn.js?v=97', 'docs.js?v=97', 'school.js?v=97', 'prefs.js?v=97', 'extras.js?v=97', 'more.js?v=97', 'website.js?v=97', 'deck.js?v=97', 'overnight.js?v=97', 'biz.js?v=97', 'deck.css?v=97', 'trail.css?v=97', 'dusk.css?v=97', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
