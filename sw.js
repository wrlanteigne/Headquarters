// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v190';
const SHELL = ['./', 'index.html', 'theme.js?v=190', 'vendor/supabase-2.120.0.js?v=190', 'styles.css?v=190', 'config.js?v=190', 'plans.js?v=190', 'calc.js?v=190', 'tabs.js?v=190', 'app.js?v=190', 'swipe.js?v=190', 'fx.js?v=190', 'bottomnav.js?v=190', 'ui.js?v=190', 'mail.js?v=190', 'calendar.js?v=190', 'learn-data.js?v=190', 'learn.js?v=190', 'docs.js?v=190', 'school.js?v=190', 'prefs.js?v=190', 'extras.js?v=190', 'more.js?v=190', 'website.js?v=190', 'deck.js?v=190', 'body.js?v=190', 'workout.js?v=190', 'food.js?v=190', 'explore.js?v=190', 'manifesto.js?v=190', 'lab.js?v=190', 'founder.js?v=190', 'vaultcrypto.js?v=190', 'vault.js?v=190', 'review.js?v=190', 'lifeos.js?v=190', 'french.js?v=190', 'game.js?v=190', 'chapter.js?v=190', 'life.js?v=190', 'notify.js?v=190', 'biz.js?v=190', 'deck.css?v=190', 'trail.css?v=190', 'dusk.css?v=190', 'tabs.css?v=190', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=190N) and photos never change under the same name: serve them from the cache instantly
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
