// Keeps the app shell available offline. Network first, so updates show up right away.
const CACHE = 'hq-v51';
const SHELL = ['./', 'index.html', 'styles.css?v=51', 'config.js?v=51', 'plans.js?v=51', 'calc.js?v=51', 'tabs.js?v=51', 'app.js?v=51', 'ui.js?v=51', 'mail.js?v=51', 'calendar.js?v=51', 'learn-data.js?v=51', 'learn.js?v=51', 'docs.js?v=51', 'school.js?v=51', 'prefs.js?v=51', 'extras.js?v=51', 'more.js?v=51', 'website.js?v=51', 'deck.js?v=51', 'overnight.js?v=51', 'biz.js?v=51', 'deck.css?v=51', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
