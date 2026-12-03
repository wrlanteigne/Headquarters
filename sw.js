// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v65';
const SHELL = ['./', 'index.html', 'styles.css?v=65', 'config.js?v=65', 'plans.js?v=65', 'calc.js?v=65', 'tabs.js?v=65', 'app.js?v=65', 'ui.js?v=65', 'mail.js?v=65', 'calendar.js?v=65', 'learn-data.js?v=65', 'learn.js?v=65', 'docs.js?v=65', 'school.js?v=65', 'prefs.js?v=65', 'extras.js?v=65', 'more.js?v=65', 'website.js?v=65', 'deck.js?v=65', 'overnight.js?v=65', 'biz.js?v=65', 'deck.css?v=65', 'trail.css?v=65', 'dusk.css?v=65', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
