// SpaceTwinz Calls: keeps the app shell available so it opens like an installed app.
const CACHE = 'st-calls-v16';
const SHELL = ['./', 'index.html', 'app.css', 'outfit.woff2', 'call-core.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/call/admin') || u.pathname.startsWith('/api/') || u.pathname.startsWith('/admin/') || u.pathname.endsWith('/spaces.json')) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list[0];
    if (c) return c.navigate ? c.navigate(url).then(w => (w || c).focus()) : c.focus();
    return self.clients.openWindow(url);
  }));
});

// A visitor is calling and the app is closed: our ringing server sent a push. Show a strong alert.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch {}
  if (d.type === 'msg') {
    // A visitor texted or sent a booking request from the tour.
    return e.waitUntil(self.registration.showNotification(d.title || 'New message from a visitor', {
      body: d.body || 'Tap to read', tag: 'st-msg-' + (d.convo || ''), renotify: true, icon: 'icon-192.png', badge: 'icon-192.png',
      vibrate: [200, 100, 200], timestamp: Number(d.at) || Date.now(), data: { url: './?convo=' + encodeURIComponent(d.convo || '') },
    }));
  }
  if (d.type !== 'call') return;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const test = d.space === '(test)';
    // Only skip when the owner is looking at the app right now (it rings by itself then). Phones can report a
    // closed app as 'visible', and iPhones stop alerts for apps that skip them, so otherwise always alert.
    if (!test && list.some(c => c.focused)) return;
    const what = d.kind === 'voice' ? '📞 Voice call' : '📹 Video call';
    return self.registration.showNotification(what + ' from a visitor', {
      body: test ? 'Test alert: calls will reach this phone even when the app is closed.' : (d.space ? 'In your tour of ' + d.space + '. ' : '') + 'Tap to answer.',
      tag: 'st-call', renotify: true, requireInteraction: true, icon: 'icon-192.png', badge: 'icon-192.png',
      vibrate: [600, 300, 600, 300, 600, 300, 600], timestamp: d.at || Date.now(),
      data: { url: './?answer=1' }, actions: [{ action: 'answer', title: 'Answer' }],
    });
  }));
});
