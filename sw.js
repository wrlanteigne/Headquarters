// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v141';
const SHELL = ['./', 'index.html', 'vendor/supabase-2.120.0.js?v=141', 'styles.css?v=141', 'config.js?v=141', 'plans.js?v=141', 'calc.js?v=141', 'tabs.js?v=141', 'app.js?v=141', 'swipe.js?v=141', 'fx.js?v=141', 'bottomnav.js?v=141', 'ui.js?v=141', 'mail.js?v=141', 'calendar.js?v=141', 'learn-data.js?v=141', 'learn.js?v=141', 'docs.js?v=141', 'school.js?v=141', 'prefs.js?v=141', 'extras.js?v=141', 'more.js?v=141', 'website.js?v=141', 'deck.js?v=141', 'life.js?v=141', 'biz.js?v=141', 'deck.css?v=141', 'trail.css?v=141', 'dusk.css?v=141', 'tabs.css?v=141', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=141N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});
