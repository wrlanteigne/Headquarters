// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v118';
const SHELL = ['./', 'index.html', 'styles.css?v=118', 'config.js?v=118', 'plans.js?v=118', 'calc.js?v=118', 'tabs.js?v=118', 'app.js?v=118', 'swipe.js?v=118', 'fx.js?v=118', 'bottomnav.js?v=118', 'ui.js?v=118', 'mail.js?v=118', 'calendar.js?v=118', 'learn-data.js?v=118', 'learn.js?v=118', 'docs.js?v=118', 'school.js?v=118', 'prefs.js?v=118', 'extras.js?v=118', 'more.js?v=118', 'website.js?v=118', 'deck.js?v=118', 'biz.js?v=118', 'deck.css?v=118', 'trail.css?v=118', 'dusk.css?v=118', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=118N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
