// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v124';
const SHELL = ['./', 'index.html', 'styles.css?v=124', 'config.js?v=124', 'plans.js?v=124', 'calc.js?v=124', 'tabs.js?v=124', 'app.js?v=124', 'swipe.js?v=124', 'fx.js?v=124', 'bottomnav.js?v=124', 'ui.js?v=124', 'mail.js?v=124', 'calendar.js?v=124', 'learn-data.js?v=124', 'learn.js?v=124', 'docs.js?v=124', 'school.js?v=124', 'prefs.js?v=124', 'extras.js?v=124', 'more.js?v=124', 'website.js?v=124', 'deck.js?v=124', 'biz.js?v=124', 'deck.css?v=124', 'trail.css?v=124', 'dusk.css?v=124', 'tabs.css?v=124', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=124N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
