// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v56';
const SHELL = ['./', 'index.html', 'styles.css?v=56', 'config.js?v=56', 'plans.js?v=56', 'calc.js?v=56', 'tabs.js?v=56', 'app.js?v=56', 'ui.js?v=56', 'mail.js?v=56', 'calendar.js?v=56', 'learn-data.js?v=56', 'learn.js?v=56', 'docs.js?v=56', 'school.js?v=56', 'prefs.js?v=56', 'extras.js?v=56', 'more.js?v=56', 'website.js?v=56', 'deck.js?v=56', 'overnight.js?v=56', 'biz.js?v=56', 'deck.css?v=56', 'trail.css?v=56', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
