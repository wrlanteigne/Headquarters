// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v117';
const SHELL = ['./', 'index.html', 'styles.css?v=1105', 'config.js?v=1105', 'plans.js?v=1105', 'calc.js?v=1105', 'tabs.js?v=1105', 'app.js?v=1105', 'swipe.js?v=1105', 'fx.js?v=1105', 'bottomnav.js?v=1105', 'ui.js?v=1105', 'mail.js?v=1105', 'calendar.js?v=1105', 'learn-data.js?v=1105', 'learn.js?v=1105', 'docs.js?v=1105', 'school.js?v=1105', 'prefs.js?v=1105', 'extras.js?v=1105', 'more.js?v=1105', 'website.js?v=1105', 'deck.js?v=1105', 'biz.js?v=1105', 'deck.css?v=1105', 'trail.css?v=1105', 'dusk.css?v=1105', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=1N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
