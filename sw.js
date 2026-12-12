// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v163';
const SHELL = ['./', 'index.html', 'theme.js?v=163', 'vendor/supabase-2.120.0.js?v=163', 'styles.css?v=163', 'config.js?v=163', 'plans.js?v=163', 'calc.js?v=163', 'tabs.js?v=163', 'app.js?v=163', 'swipe.js?v=163', 'fx.js?v=163', 'bottomnav.js?v=163', 'ui.js?v=163', 'mail.js?v=163', 'calendar.js?v=163', 'learn-data.js?v=163', 'learn.js?v=163', 'docs.js?v=163', 'school.js?v=163', 'prefs.js?v=163', 'extras.js?v=163', 'more.js?v=163', 'website.js?v=163', 'deck.js?v=163', 'body.js?v=163', 'workout.js?v=163', 'food.js?v=163', 'explore.js?v=163', 'manifesto.js?v=163', 'founder.js?v=163', 'vaultcrypto.js?v=163', 'vault.js?v=163', 'review.js?v=163', 'lifeos.js?v=163', 'life.js?v=163', 'notify.js?v=163', 'biz.js?v=163', 'deck.css?v=163', 'trail.css?v=163', 'dusk.css?v=163', 'tabs.css?v=163', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=163N) and photos never change under the same name: serve them from the cache instantly
  if (u.searchParams.has('v') || /\/(img|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)));
    return;
  }
  // Everything else (the page itself): network first, so updates show up right away
  e.respondWith(fetch(req).then(keep).catch(() => caches.match(e.request)));
});

// Reminders (v142): show a push, and open HQ at the right tab when it is tapped
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = {title: 'HQ', body: e.data ? e.data.text() : ''}; }
  // The same tag replaces an earlier notification of that kind and day, so nothing stacks up twice
  e.waitUntil(self.registration.showNotification(d.title || 'HQ', {body: d.body || '', tag: d.tag || 'hq', renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: {url: d.url || './'}}));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then((list) => {
    const open = list.find((c) => c.url.startsWith(self.registration.scope));
    if (open) { open.postMessage({nav: url}); return open.focus(); }
    return self.clients.openWindow(url);
  }));
});
