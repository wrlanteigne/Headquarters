// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v134';
const SHELL = ['./', 'index.html', 'vendor/supabase-2.120.0.js?v=134', 'styles.css?v=134', 'config.js?v=134', 'plans.js?v=134', 'calc.js?v=134', 'tabs.js?v=134', 'app.js?v=134', 'swipe.js?v=134', 'fx.js?v=134', 'bottomnav.js?v=134', 'ui.js?v=134', 'mail.js?v=134', 'calendar.js?v=134', 'learn-data.js?v=134', 'learn.js?v=134', 'docs.js?v=134', 'school.js?v=134', 'prefs.js?v=134', 'extras.js?v=134', 'more.js?v=134', 'website.js?v=134', 'deck.js?v=134', 'biz.js?v=134', 'deck.css?v=134', 'trail.css?v=134', 'dusk.css?v=134', 'tabs.css?v=134', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=134N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
