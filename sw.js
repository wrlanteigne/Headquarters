// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v135';
const SHELL = ['./', 'index.html', 'vendor/supabase-2.120.0.js?v=135', 'styles.css?v=135', 'config.js?v=135', 'plans.js?v=135', 'calc.js?v=135', 'tabs.js?v=135', 'app.js?v=135', 'swipe.js?v=135', 'fx.js?v=135', 'bottomnav.js?v=135', 'ui.js?v=135', 'mail.js?v=135', 'calendar.js?v=135', 'learn-data.js?v=135', 'learn.js?v=135', 'docs.js?v=135', 'school.js?v=135', 'prefs.js?v=135', 'extras.js?v=135', 'more.js?v=135', 'website.js?v=135', 'deck.js?v=135', 'biz.js?v=135', 'deck.css?v=135', 'trail.css?v=135', 'dusk.css?v=135', 'tabs.css?v=135', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=135N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
