/* Koma service worker: keeps the app itself on the phone so it opens offline. Your titles live in the app's own storage, not here. */
const CACHE = 'koma-v1';
const FILES = ['index.html', 'manifest.webmanifest', 'pdf.min.js', 'pdf.worker.min.js', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const INDEX = () => new URL('index.html', self.registration.scope).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Open from the saved copy right away, and quietly refresh it from the network when there is one. */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.searchParams.has('fresh')) return; /* the Refresh button asks for the live copy */
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = req.mode === 'navigate' ? INDEX() : req;
    const cached = await cache.match(key, { ignoreSearch: true });
    const net = fetch(key).then(r => { if (r && r.ok) cache.put(key, r.clone()); return r; }).catch(() => null);
    if (cached) { e.waitUntil(net); return cached; }
    return (await net) || new Response('Offline', { status: 503 });
  })());
});
