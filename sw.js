/* Jaringan dulu supaya selalu versi terbaru; kalau offline pakai salinan tersimpan. */
const CACHE = 'aruswish-v3';
const FILES = ['./', 'index.html', 'style.css', 'vapor.css', 'fx.js', 'icon-maskable.png', 'firebase-config.js', 'store.js', 'calc.js', 'app.js', 'extra.js', 'plus.js', 'pwa.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  const ours = u.origin === location.origin || ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(u.hostname);
  if (e.request.method !== 'GET' || !ours) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || Response.error())));
});
