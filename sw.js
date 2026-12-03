// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v76';
const SHELL = ['./', 'index.html', 'styles.css?v=76', 'config.js?v=76', 'plans.js?v=76', 'calc.js?v=76', 'tabs.js?v=76', 'app.js?v=76', 'ui.js?v=76', 'mail.js?v=76', 'calendar.js?v=76', 'learn-data.js?v=76', 'learn.js?v=76', 'docs.js?v=76', 'school.js?v=76', 'prefs.js?v=76', 'extras.js?v=76', 'more.js?v=76', 'website.js?v=76', 'deck.js?v=76', 'overnight.js?v=76', 'biz.js?v=76', 'deck.css?v=76', 'trail.css?v=76', 'dusk.css?v=76', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
