// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v83';
const SHELL = ['./', 'index.html', 'styles.css?v=83', 'config.js?v=83', 'plans.js?v=83', 'calc.js?v=83', 'tabs.js?v=83', 'app.js?v=83', 'swipe.js?v=83', 'ui.js?v=83', 'mail.js?v=83', 'calendar.js?v=83', 'learn-data.js?v=83', 'learn.js?v=83', 'docs.js?v=83', 'school.js?v=83', 'prefs.js?v=83', 'extras.js?v=83', 'more.js?v=83', 'website.js?v=83', 'deck.js?v=83', 'overnight.js?v=83', 'biz.js?v=83', 'deck.css?v=83', 'trail.css?v=83', 'dusk.css?v=83', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
