// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v123';
const SHELL = ['./', 'index.html', 'styles.css?v=123', 'config.js?v=123', 'plans.js?v=123', 'calc.js?v=123', 'tabs.js?v=123', 'app.js?v=123', 'swipe.js?v=123', 'fx.js?v=123', 'bottomnav.js?v=123', 'ui.js?v=123', 'mail.js?v=123', 'calendar.js?v=123', 'learn-data.js?v=123', 'learn.js?v=123', 'docs.js?v=123', 'school.js?v=123', 'prefs.js?v=123', 'extras.js?v=123', 'more.js?v=123', 'website.js?v=123', 'deck.js?v=123', 'biz.js?v=123', 'deck.css?v=123', 'trail.css?v=123', 'dusk.css?v=123', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=123N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
