// Keeps the app shell available offline. The page is network first; versioned files and photos are cache first.
const CACHE = 'hq-v178';
const SHELL = ['./', 'index.html', 'theme.js?v=178', 'vendor/supabase-2.120.0.js?v=178', 'styles.css?v=178', 'config.js?v=178', 'plans.js?v=178', 'calc.js?v=178', 'tabs.js?v=178', 'app.js?v=178', 'swipe.js?v=178', 'fx.js?v=178', 'bottomnav.js?v=178', 'ui.js?v=178', 'mail.js?v=178', 'calendar.js?v=178', 'learn-data.js?v=178', 'learn.js?v=178', 'docs.js?v=178', 'school.js?v=178', 'prefs.js?v=178', 'extras.js?v=178', 'more.js?v=178', 'website.js?v=178', 'deck.js?v=178', 'body.js?v=178', 'workout.js?v=178', 'food.js?v=178', 'explore.js?v=178', 'manifesto.js?v=178', 'lab.js?v=178', 'founder.js?v=178', 'vaultcrypto.js?v=178', 'vault.js?v=178', 'review.js?v=178', 'lifeos.js?v=178', 'french.js?v=178', 'chapter.js?v=178', 'life.js?v=178', 'notify.js?v=178', 'biz.js?v=178', 'deck.css?v=178', 'trail.css?v=178', 'dusk.css?v=178', 'tabs.css?v=178', 'icons/contours.svg', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  const keep = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; };
  // Versioned files (?v=178N) and photos never change under the same name: serve them from the cache instantly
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
