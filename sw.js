// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v90';
const SHELL = ['./', 'index.html', 'styles.css?v=90', 'config.js?v=90', 'plans.js?v=90', 'calc.js?v=90', 'tabs.js?v=90', 'app.js?v=90', 'swipe.js?v=90', 'ui.js?v=90', 'mail.js?v=90', 'calendar.js?v=90', 'learn-data.js?v=90', 'learn.js?v=90', 'docs.js?v=90', 'school.js?v=90', 'prefs.js?v=90', 'extras.js?v=90', 'more.js?v=90', 'website.js?v=90', 'deck.js?v=90', 'overnight.js?v=90', 'biz.js?v=90', 'deck.css?v=90', 'trail.css?v=90', 'dusk.css?v=90', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
