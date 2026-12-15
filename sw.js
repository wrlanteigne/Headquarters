// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v188';
const SHELL = ['./', 'index.html', 'theme.js?v=188', 'vendor/supabase-2.120.0.js?v=188', 'styles.css?v=188', 'config.js?v=188', 'plans.js?v=188', 'calc.js?v=188', 'tabs.js?v=188', 'app.js?v=188', 'swipe.js?v=188', 'fx.js?v=188', 'bottomnav.js?v=188', 'ui.js?v=188', 'mail.js?v=188', 'calendar.js?v=188', 'learn-data.js?v=188', 'learn.js?v=188', 'docs.js?v=188', 'school.js?v=188', 'prefs.js?v=188', 'extras.js?v=188', 'more.js?v=188', 'website.js?v=188', 'deck.js?v=188', 'body.js?v=188', 'workout.js?v=188', 'food.js?v=188', 'explore.js?v=188', 'manifesto.js?v=188', 'lab.js?v=188', 'founder.js?v=188', 'vaultcrypto.js?v=188', 'vault.js?v=188', 'review.js?v=188', 'lifeos.js?v=188', 'french.js?v=188', 'game.js?v=188', 'chapter.js?v=188', 'life.js?v=188', 'notify.js?v=188', 'biz.js?v=188', 'deck.css?v=188', 'trail.css?v=188', 'dusk.css?v=188', 'tabs.css?v=188', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=188N) and photos never change under the same name: serve them from the cache instantly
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
