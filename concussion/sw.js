// Offline support for /concussion/ only. Network first, so content updates win;
// falls back to the saved copy when the signal is slow or gone.
// Bump CACHE when the list of files changes.
const CACHE = 'concussion-v2';
const FILES = [
  '/concussion/',
  '/concussion/fr/',
  '/concussion/sideline/',
  '/concussion/sideline/manifest.webmanifest',
  '/concussion/sideline/icon-180.png',
  '/concussion/sideline/icon-512.png'
];
const TIMEOUT = 2500;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('concussion-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !FILES.includes(url.pathname)) return;
  const key = url.pathname;
  const network = fetch(key, { cache: 'no-cache' }).then(async (res) => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(network.catch(() => {}));
  e.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(key);
    if (!saved) return network;
    return Promise.race([
      network.then((res) => (res.ok ? res : saved), () => saved),
      new Promise((done) => setTimeout(() => done(saved), TIMEOUT))
    ]);
  })());
});
