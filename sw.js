// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v140';
const SHELL = ['./', 'index.html', 'vendor/supabase-2.120.0.js?v=140', 'styles.css?v=140', 'config.js?v=140', 'plans.js?v=140', 'calc.js?v=140', 'tabs.js?v=140', 'app.js?v=140', 'swipe.js?v=140', 'fx.js?v=140', 'bottomnav.js?v=140', 'ui.js?v=140', 'mail.js?v=140', 'calendar.js?v=140', 'learn-data.js?v=140', 'learn.js?v=140', 'docs.js?v=140', 'school.js?v=140', 'prefs.js?v=140', 'extras.js?v=140', 'more.js?v=140', 'website.js?v=140', 'deck.js?v=140', 'biz.js?v=140', 'deck.css?v=140', 'trail.css?v=140', 'dusk.css?v=140', 'tabs.css?v=140', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=140N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
