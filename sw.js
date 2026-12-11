// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v137';
const SHELL = ['./', 'index.html', 'vendor/supabase-2.120.0.js?v=137', 'styles.css?v=137', 'config.js?v=137', 'plans.js?v=137', 'calc.js?v=137', 'tabs.js?v=137', 'app.js?v=137', 'swipe.js?v=137', 'fx.js?v=137', 'bottomnav.js?v=137', 'ui.js?v=137', 'mail.js?v=137', 'calendar.js?v=137', 'learn-data.js?v=137', 'learn.js?v=137', 'docs.js?v=137', 'school.js?v=137', 'prefs.js?v=137', 'extras.js?v=137', 'more.js?v=137', 'website.js?v=137', 'deck.js?v=137', 'biz.js?v=137', 'deck.css?v=137', 'trail.css?v=137', 'dusk.css?v=137', 'tabs.css?v=137', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=137N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
