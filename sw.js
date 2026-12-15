// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v181';
const SHELL = ['./', 'index.html', 'theme.js?v=181', 'vendor/supabase-2.120.0.js?v=181', 'styles.css?v=181', 'config.js?v=181', 'plans.js?v=181', 'calc.js?v=181', 'tabs.js?v=181', 'app.js?v=181', 'swipe.js?v=181', 'fx.js?v=181', 'bottomnav.js?v=181', 'ui.js?v=181', 'mail.js?v=181', 'calendar.js?v=181', 'learn-data.js?v=181', 'learn.js?v=181', 'docs.js?v=181', 'school.js?v=181', 'prefs.js?v=181', 'extras.js?v=181', 'more.js?v=181', 'website.js?v=181', 'deck.js?v=181', 'body.js?v=181', 'workout.js?v=181', 'food.js?v=181', 'explore.js?v=181', 'manifesto.js?v=181', 'lab.js?v=181', 'founder.js?v=181', 'vaultcrypto.js?v=181', 'vault.js?v=181', 'review.js?v=181', 'lifeos.js?v=181', 'french.js?v=181', 'game.js?v=181', 'chapter.js?v=181', 'life.js?v=181', 'notify.js?v=181', 'biz.js?v=181', 'deck.css?v=181', 'trail.css?v=181', 'dusk.css?v=181', 'tabs.css?v=181', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=181N) and photos never change under the same name: serve them from the cache instantly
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
