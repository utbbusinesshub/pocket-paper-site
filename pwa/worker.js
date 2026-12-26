// Precache only build-time public resources. No uploads, blobs, file contents,
// user-selected filenames, arbitrary URLs, tracking requests or API responses.
const CACHE = '__CACHE__';
const ASSETS = __ASSETS__;
const ALLOWED = new Set(ASSETS);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (let n = 0; n < ASSETS.length; n += 16) {
      await cache.addAll(ASSETS.slice(n, n + 16).map(path => new Request(path, {cache:'reload'})));
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('pawper-public-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !ALLOWED.has(url.pathname) ||
      req.headers.has('range')) return;
  // Network first: the installed app sees the same newest version as the website.
  // On a network failure, use the known public build snapshot, never private data.
  event.respondWith((async () => {
    try { return await fetch(req, req.mode === 'navigate' ? {cache:'no-store'} : undefined); }
    catch (_) {
      const cache = await caches.open(CACHE);
      const stored = await cache.match(url.pathname);
      return stored || Response.error();
    }
  })());
});
