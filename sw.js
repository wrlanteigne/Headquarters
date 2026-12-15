// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v192';
const SHELL = ['./', 'index.html', 'theme.js?v=192', 'vendor/supabase-2.120.0.js?v=192', 'styles.css?v=192', 'config.js?v=192', 'plans.js?v=192', 'calc.js?v=192', 'tabs.js?v=192', 'app.js?v=192', 'swipe.js?v=192', 'fx.js?v=192', 'bottomnav.js?v=192', 'ui.js?v=192', 'mail.js?v=192', 'calendar.js?v=192', 'learn-data.js?v=192', 'learn.js?v=192', 'docs.js?v=192', 'school.js?v=192', 'prefs.js?v=192', 'extras.js?v=192', 'more.js?v=192', 'website.js?v=192', 'deck.js?v=192', 'body.js?v=192', 'workout.js?v=192', 'food.js?v=192', 'explore.js?v=192', 'manifesto.js?v=192', 'lab.js?v=192', 'founder.js?v=192', 'vaultcrypto.js?v=192', 'vault.js?v=192', 'review.js?v=192', 'lifeos.js?v=192', 'french.js?v=192', 'game.js?v=192', 'chapter.js?v=192', 'life.js?v=192', 'notify.js?v=192', 'biz.js?v=192', 'deck.css?v=192', 'trail.css?v=192', 'dusk.css?v=192', 'tabs.css?v=192', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=192N) and photos never change under the same name: serve them from the cache instantly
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
