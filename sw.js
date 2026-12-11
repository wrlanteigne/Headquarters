// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v132';
const SHELL = ['./', 'index.html', 'vendor/supabase-2.120.0.js?v=132', 'styles.css?v=132', 'config.js?v=132', 'plans.js?v=132', 'calc.js?v=132', 'tabs.js?v=132', 'app.js?v=132', 'swipe.js?v=132', 'fx.js?v=132', 'bottomnav.js?v=132', 'ui.js?v=132', 'mail.js?v=132', 'calendar.js?v=132', 'learn-data.js?v=132', 'learn.js?v=132', 'docs.js?v=132', 'school.js?v=132', 'prefs.js?v=132', 'extras.js?v=132', 'more.js?v=132', 'website.js?v=132', 'deck.js?v=132', 'biz.js?v=132', 'deck.css?v=132', 'trail.css?v=132', 'dusk.css?v=132', 'tabs.css?v=132', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=132N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
