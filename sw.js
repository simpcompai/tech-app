importScripts('config.js');
const mark = (id, st) => id && self.API_URL ? fetch(self.API_URL, { method: 'POST', body: JSON.stringify({ action: 'alertMark', id, st }) }).catch(() => {}) : null;
const V = 'tech-5', SHELL = ['./', 'index.html', 'app.css', 'app.js', 'config.js', 'icon-192.png', 'logo.png', 'mark.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.searchParams.has('live')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  const must = d.kind === 'assign' || d.kind === 'arrive' || d.kind === 'late';
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'משימות טכנאים', {
      body: d.body || '', tag: d.tag || 'x', renotify: true, silent: false, requireInteraction: must, timestamp: Date.now(),
      dir: 'rtl', lang: 'he', icon: 'icon-192.png', badge: 'badge.png', vibrate: d.vib === false ? [] : [250, 120, 250, 120, 400],
      actions: d.id ? [{ action: 'ack', title: 'קיבלתי' }, { action: 'open', title: 'פתיחה' }] : [], data: { go: d.go || '', id: d.id || '' }
    }),
    mark(d.id, 'shown'),
    self.navigator.setAppBadge ? self.registration.getNotifications().then(n => self.navigator.setAppBadge(n.length + 1)).catch(() => {}) : null,
    clients.matchAll({ type: 'window' }).then(cs => cs.forEach(c => c.postMessage({ push: d })))
  ]));
});
self.addEventListener('notificationclick', e => {
  const { go, id } = e.notification.data;
  e.notification.close();
  if (e.action === 'ack') return e.waitUntil(mark(id, 'ack'));
  e.waitUntil(Promise.all([mark(id, 'ack'), clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    if (cs[0]) { cs[0].postMessage({ go }); return cs[0].focus(); }
    return clients.openWindow('./?go=' + encodeURIComponent(go));
  })]));
});
