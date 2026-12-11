// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v133';
const SHELL = ['./', 'index.html', 'vendor/supabase-2.120.0.js?v=133', 'styles.css?v=133', 'config.js?v=133', 'plans.js?v=133', 'calc.js?v=133', 'tabs.js?v=133', 'app.js?v=133', 'swipe.js?v=133', 'fx.js?v=133', 'bottomnav.js?v=133', 'ui.js?v=133', 'mail.js?v=133', 'calendar.js?v=133', 'learn-data.js?v=133', 'learn.js?v=133', 'docs.js?v=133', 'school.js?v=133', 'prefs.js?v=133', 'extras.js?v=133', 'more.js?v=133', 'website.js?v=133', 'deck.js?v=133', 'biz.js?v=133', 'deck.css?v=133', 'trail.css?v=133', 'dusk.css?v=133', 'tabs.css?v=133', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=133N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
