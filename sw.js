// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v127';
const SHELL = ['./', 'index.html', 'vendor/supabase-2.120.0.js?v=127', 'styles.css?v=127', 'config.js?v=127', 'plans.js?v=127', 'calc.js?v=127', 'tabs.js?v=127', 'app.js?v=127', 'swipe.js?v=127', 'fx.js?v=127', 'bottomnav.js?v=127', 'ui.js?v=127', 'mail.js?v=127', 'calendar.js?v=127', 'learn-data.js?v=127', 'learn.js?v=127', 'docs.js?v=127', 'school.js?v=127', 'prefs.js?v=127', 'extras.js?v=127', 'more.js?v=127', 'website.js?v=127', 'deck.js?v=127', 'biz.js?v=127', 'deck.css?v=127', 'trail.css?v=127', 'dusk.css?v=127', 'tabs.css?v=127', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=127N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
