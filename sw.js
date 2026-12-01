// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v39';
const SHELL = ['./', 'index.html', 'styles.css?v=39', 'config.js?v=39', 'plans.js?v=39', 'calc.js?v=39', 'tabs.js?v=39', 'app.js?v=39', 'ui.js?v=39', 'mail.js?v=39', 'calendar.js?v=39', 'learn-data.js?v=39', 'learn.js?v=39', 'docs.js?v=39', 'school.js?v=39', 'prefs.js?v=39', 'extras.js?v=39', 'more.js?v=39', 'website.js?v=39', 'deck.js?v=39', 'overnight.js?v=39', 'biz.js?v=39', 'deck.css?v=39', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
