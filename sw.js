// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v103';
const SHELL = ['./', 'index.html', 'styles.css?v=103', 'config.js?v=103', 'plans.js?v=103', 'calc.js?v=103', 'tabs.js?v=103', 'app.js?v=103', 'swipe.js?v=103', 'fx.js?v=103', 'bottomnav.js?v=103', 'ui.js?v=103', 'mail.js?v=103', 'calendar.js?v=103', 'learn-data.js?v=103', 'learn.js?v=103', 'docs.js?v=103', 'school.js?v=103', 'prefs.js?v=103', 'extras.js?v=103', 'more.js?v=103', 'website.js?v=103', 'deck.js?v=103', 'overnight.js?v=103', 'biz.js?v=103', 'deck.css?v=103', 'trail.css?v=103', 'dusk.css?v=103', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
