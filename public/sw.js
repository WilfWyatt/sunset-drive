/* Sunset Drive service worker: cache the game so it opens and plays offline. */

const CACHE = 'sunset-drive-v1';
const SCOPE = self.registration.scope;

const urlFor = (path) => new URL(path, SCOPE).href;

const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

async function cacheBuiltAssets(cache, html) {
  const found = html.match(/assets[/][A-Za-z0-9._-]+/g) || [];
  const assets = Array.from(new Set(found), (path) => urlFor(path));
  if (assets.length) await cache.addAll(assets);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(CORE.map(urlFor));
      const res = await fetch(urlFor('./index.html'), { cache: 'reload' });
      if (res && res.ok) {
        await cache.put(urlFor('./index.html'), res.clone());
        await cacheBuiltAssets(cache, await res.text());
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const old = keys.filter((key) => key.startsWith('sunset-drive-') && key !== CACHE);
      await Promise.all(old.map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const target = new URL(req.url);
  if (target.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) await cache.put(urlFor('./index.html'), fresh.clone());
          return fresh;
        } catch {
          const cached = (await cache.match(urlFor('./index.html'))) || (await cache.match(urlFor('./')));
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) await cache.put(req, fresh.clone());
        return fresh;
      } catch {
        return Response.error();
      }
    })()
  );
});
