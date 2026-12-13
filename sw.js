// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v166';
const SHELL = ['./', 'index.html', 'theme.js?v=166', 'vendor/supabase-2.120.0.js?v=166', 'styles.css?v=166', 'config.js?v=166', 'plans.js?v=166', 'calc.js?v=166', 'tabs.js?v=166', 'app.js?v=166', 'swipe.js?v=166', 'fx.js?v=166', 'bottomnav.js?v=166', 'ui.js?v=166', 'mail.js?v=166', 'calendar.js?v=166', 'learn-data.js?v=166', 'learn.js?v=166', 'docs.js?v=166', 'school.js?v=166', 'prefs.js?v=166', 'extras.js?v=166', 'more.js?v=166', 'website.js?v=166', 'deck.js?v=166', 'body.js?v=166', 'workout.js?v=166', 'food.js?v=166', 'explore.js?v=166', 'manifesto.js?v=166', 'lab.js?v=166', 'founder.js?v=166', 'vaultcrypto.js?v=166', 'vault.js?v=166', 'review.js?v=166', 'lifeos.js?v=166', 'life.js?v=166', 'notify.js?v=166', 'biz.js?v=166', 'deck.css?v=166', 'trail.css?v=166', 'dusk.css?v=166', 'tabs.css?v=166', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=166N) and photos never change under the same name: serve them from the cache instantly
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
