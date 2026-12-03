// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v92';
const SHELL = ['./', 'index.html', 'styles.css?v=92', 'config.js?v=92', 'plans.js?v=92', 'calc.js?v=92', 'tabs.js?v=92', 'app.js?v=92', 'swipe.js?v=92', 'ui.js?v=92', 'mail.js?v=92', 'calendar.js?v=92', 'learn-data.js?v=92', 'learn.js?v=92', 'docs.js?v=92', 'school.js?v=92', 'prefs.js?v=92', 'extras.js?v=92', 'more.js?v=92', 'website.js?v=92', 'deck.js?v=92', 'overnight.js?v=92', 'biz.js?v=92', 'deck.css?v=92', 'trail.css?v=92', 'dusk.css?v=92', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
