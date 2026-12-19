const version = 'kushwaha-2.0.1'
const shell = [
  './',
  './index.html',
  './register.html',
  './shop.css',
  './app.js',
  './store.js',
  './ocr.js',
  './receipt.js',
  './art.js',
  './digits.bin',
  './192.png',
  './512.png',
  './sale.wav',
  './app.webmanifest',
]
self.oninstall = (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(version)
      await cache.addAll(shell.map((p) => new Request(p, { cache: 'reload' })))
      await self.skipWaiting()
    })(),
  )
self.onactivate = (e) =>
  e.waitUntil(
    (async () => {
      await self.clients.claim()
      for (const key of await caches.keys())
        if (key !== version && (key === 'thread-v1' || key.startsWith('kushwaha-')))
          await caches.delete(key)
    })(),
  )
self.onfetch = (e) => {
  const url = new URL(e.request.url)
  if (
    e.request.method === 'GET' &&
    url.origin === location.origin &&
    shell.some((s) => new URL(s, self.location).pathname === url.pathname)
  ) {
    e.respondWith(
      caches
        .open(version)
        .then(async (c) => (await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)),
    )
  }
}
