// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v48';
const SHELL = ['./', 'index.html', 'styles.css?v=48', 'config.js?v=48', 'plans.js?v=48', 'calc.js?v=48', 'tabs.js?v=48', 'app.js?v=48', 'ui.js?v=48', 'mail.js?v=48', 'calendar.js?v=48', 'learn-data.js?v=48', 'learn.js?v=48', 'docs.js?v=48', 'school.js?v=48', 'prefs.js?v=48', 'extras.js?v=48', 'more.js?v=48', 'website.js?v=48', 'deck.js?v=48', 'overnight.js?v=48', 'biz.js?v=48', 'deck.css?v=48', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
