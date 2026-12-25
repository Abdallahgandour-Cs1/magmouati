/* Mr.king - offline shell */
const CACHE = 'mrking-v18';
const ASSETS = ['./', './index.html', './manifest.json', './favicon-32-v2.png',
  './icon-192-v2.png', './icon-512-v2.png', './icon-512-maskable-v2.png', './apple-touch-icon-v2.png'];

self.addEventListener('install', function (e) {
  e.waitUntil((async function () {
    const c = await caches.open(CACHE);
    // cache:'reload' so a new version never precaches a stale copy from the HTTP cache
    await Promise.all(ASSETS.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== location.origin) return;

  // pages: newest first, cached shell when offline
  if (req.mode === 'navigate') {
    e.respondWith((async function () {
      try {
        const res = await fetch(req, { cache: 'no-store' });
        const c = await caches.open(CACHE);
        c.put('./index.html', res.clone());
        return res;
      } catch (err) {
        return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }

  // the version file must always come from the network, never from cache
  if (new URL(req.url).pathname.replace(/\/$/, '').endsWith('/version.json')) {
    e.respondWith(fetch(req, { cache: 'no-store' }).catch(function () {
      return new Response('{"version":""}', { headers: { 'Content-Type': 'application/json' } });
    }));
    return;
  }

  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      const copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () { return Response.error(); });
  }));
});
