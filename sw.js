// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v91';
const SHELL = ['./', 'index.html', 'styles.css?v=91', 'config.js?v=91', 'plans.js?v=91', 'calc.js?v=91', 'tabs.js?v=91', 'app.js?v=91', 'swipe.js?v=91', 'ui.js?v=91', 'mail.js?v=91', 'calendar.js?v=91', 'learn-data.js?v=91', 'learn.js?v=91', 'docs.js?v=91', 'school.js?v=91', 'prefs.js?v=91', 'extras.js?v=91', 'more.js?v=91', 'website.js?v=91', 'deck.js?v=91', 'overnight.js?v=91', 'biz.js?v=91', 'deck.css?v=91', 'trail.css?v=91', 'dusk.css?v=91', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
